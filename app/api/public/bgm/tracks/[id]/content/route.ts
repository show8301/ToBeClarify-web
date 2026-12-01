import { publicClientApiUrl } from "@/lib/server/upstream-config";

type Context = { params: Promise<{ id: string }> };

async function content(request: Request, context: Context) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return new Response(null, { status: 404 });
  }

  const range = request.headers.get("range");
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 10_000);
  try {
    const upstream = await fetch(publicClientApiUrl(`/bgm/tracks/${id}/content`), {
      method: request.method,
      headers: range ? { Range: range } : undefined,
      signal: AbortSignal.any([request.signal, timeout.signal]),
      redirect: "manual",
      cache: "no-store",
    });
    const headers = new Headers({ "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "cache-control"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  } finally {
    clearTimeout(timer);
  }
}

export const GET = content;
export const HEAD = content;
