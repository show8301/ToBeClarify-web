import { getAdminApiBaseUrl } from "../../../../lib/server/upstream-config.ts";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const BODYLESS_RESPONSE_STATUSES = new Set([204, 205, 304]);

type RouteContext = { params: Promise<{ path: string[] }> };

export function isSameOriginRequest(request: Request) {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const allowedHosts = [
    new URL(request.url).host,
    request.headers.get("host"),
    request.headers.get("x-forwarded-host")?.split(",", 1)[0],
  ]
    .filter((host): host is string => Boolean(host))
    .map((host) => host.trim().toLowerCase());

  return allowedHosts.includes(originHost);
}

function rewriteAdminCookie(value: string, request: Request) {
  const secureRequest = new URL(request.url).protocol === "https:";
  return value
    .split(";")
    .map((part) => part.trim())
    .filter((part) => !part.toLowerCase().startsWith("domain="))
    .filter((part) => secureRequest || part.toLowerCase() !== "secure")
    .map((part) => part.toLowerCase().startsWith("samesite=") ? "SameSite=Lax" : part)
    .join("; ");
}

async function proxy(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return Response.json(
      { success: false, message: "拒絕跨站管理請求。", errorCode: "ADMIN_ORIGIN_MISMATCH" },
      { status: 403 },
    );
  }

  const { path } = await params;
  const notificationStream = request.method === "GET" && path.join("/") === "notifications/stream";
  const mediaUpload = request.method === "POST" && path.join("/") === "media/upload";
  const bgmUpload = request.method === "POST" && path.join("/") === "bgm/tracks";
  const bgmContent = (request.method === "GET" || request.method === "HEAD")
    && path.length === 4 && path[0] === "bgm" && path[1] === "tracks" && path[3] === "content";
  const upstreamUrl = new URL(`${getAdminApiBaseUrl()}/${path.map(encodeURIComponent).join("/")}`);
  upstreamUrl.search = new URL(request.url).search;

  const headers = new Headers({ Accept: request.headers.get("accept") || "application/json" });
  for (const name of ["content-type", "cookie", "last-event-id"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method.toUpperCase();
  const uploadLength = bgmUpload && request.headers.get("content-length");
  const range = bgmContent && request.headers.get("range");
  if (uploadLength) headers.set("Content-Length", uploadLength);
  if (range) headers.set("Range", range);

  try {
    const body = method === "GET" || method === "HEAD" ? undefined
      : bgmUpload ? request.body : await request.arrayBuffer();
    const options: RequestInit & { duplex?: "half" } = {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: bgmUpload || bgmContent ? request.signal
        : AbortSignal.any([request.signal, AbortSignal.timeout(notificationStream || mediaUpload ? 65_000 : 20_000)]),
    };
    if (bgmUpload && body) options.duplex = "half";
    const upstream = await fetch(upstreamUrl, options);

    const responseHasBody = method !== "HEAD" && !BODYLESS_RESPONSE_STATUSES.has(upstream.status);
    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    const disposition = upstream.headers.get("content-disposition");
    if (disposition) responseHeaders.set("Content-Disposition", disposition);
    if (responseHasBody || bgmContent) {
      responseHeaders.set(
        "Content-Type",
        upstream.headers.get("content-type") || "application/json; charset=utf-8",
      );
    }
    const setCookie = upstream.headers.get("set-cookie");
    if (setCookie) responseHeaders.set("Set-Cookie", rewriteAdminCookie(setCookie, request));
    if (bgmContent) {
      for (const name of ["accept-ranges", "content-range", "content-length"]) {
        const value = upstream.headers.get(name);
        if (value) responseHeaders.set(name, value);
      }
    }

    if (notificationStream && upstream.ok) responseHeaders.set("X-Accel-Buffering", "no");
    const responseBody = responseHasBody
      ? ((notificationStream && upstream.ok) || bgmContent ? upstream.body : await upstream.arrayBuffer())
      : null;
    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { success: false, message: "管理 API 暫時無法連線。", errorCode: "ADMIN_UPSTREAM_UNAVAILABLE" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const GET = proxy;
export const HEAD = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
