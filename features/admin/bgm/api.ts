import type { BgmSettings } from "@/components/bgm/types";
import { adminRequest, ApiError } from "@/features/admin/api/client.js";
import { isBgmId, isBgmSettings } from "@/lib/bgm-validation";

export type BgmAdminSettings = { settings: BgmSettings; trackIds: string[] };
export type BgmTrack = { id: string; displayName: string; durationSeconds: number | null };

function isAdminSettings(data: unknown): data is BgmAdminSettings {
  return typeof data === "object" && data !== null
    && "settings" in data && isBgmSettings(data.settings)
    && "trackIds" in data && Array.isArray(data.trackIds) && data.trackIds.every(isBgmId);
}

function isTrack(data: unknown): data is BgmTrack {
  return typeof data === "object" && data !== null && "id" in data && isBgmId(data.id)
    && "displayName" in data && typeof data.displayName === "string"
    && "durationSeconds" in data && (data.durationSeconds === null
      || (typeof data.durationSeconds === "number" && Number.isFinite(data.durationSeconds) && data.durationSeconds > 0));
}

function isTrackList(data: unknown): data is BgmTrack[] {
  return Array.isArray(data) && data.every(isTrack);
}

async function validated<T>(request: Promise<unknown>, check: (data: unknown) => data is T) {
  const data = await request;
  if (!check(data)) throw new ApiError("音樂管理 API 回應格式有誤。", { code: "BGM_RESPONSE_INVALID" });
  return data;
}

const settingsPath = "/bgm/settings";
const tracksPath = "/bgm/tracks";
const trackPath = (id: string) => `${tracksPath}/${encodeURIComponent(id)}`;

export const bgmAdminApi = {
  settings: (signal: AbortSignal) =>
    validated(adminRequest(settingsPath, { signal }), isAdminSettings),
  save: (draft: BgmAdminSettings, signal: AbortSignal) =>
    validated(adminRequest(settingsPath, {
      method: "PUT",
      body: JSON.stringify({ ...draft.settings, trackIds: draft.trackIds }),
      signal,
    }), isAdminSettings),
  tracks: (signal: AbortSignal) =>
    validated(adminRequest(tracksPath, { signal }), isTrackList),
  upload: (file: File, name: string, duration: number | null, signal: AbortSignal) => {
    const body = new FormData();
    body.append("file", file);
    body.append("name", name);
    if (duration !== null) body.append("durationSeconds", String(duration));
    return validated(adminRequest(tracksPath, { method: "POST", body, signal }), isTrack);
  },
  rename: (id: string, displayName: string, signal: AbortSignal) =>
    validated(adminRequest(trackPath(id), { method: "PATCH", body: JSON.stringify({ displayName }), signal }), isTrack),
  delete: (id: string, signal: AbortSignal) => adminRequest(trackPath(id), { method: "DELETE", signal }),
  content: (id: string) => `/api/admin${trackPath(id)}/content`,
};
