import type { BgmSettings, PublicBgm } from "@/components/bgm/types";

export function isBgmId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function isBgmVolume(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function isBgmSettings(value: unknown): value is BgmSettings {
  return typeof value === "object" && value !== null
    && "isEnabled" in value && typeof value.isEnabled === "boolean"
    && "playbackMode" in value && (value.playbackMode === "sequential" || value.playbackMode === "shuffle" || value.playbackMode === "single")
    && "startupMode" in value && (value.startupMode === "manual" || value.startupMode === "auto")
    && "defaultVolume" in value && isBgmVolume(value.defaultVolume);
}

export function isPublicBgm(value: unknown): value is PublicBgm {
  return typeof value === "object" && value !== null
    && "settings" in value && isBgmSettings(value.settings)
    && "tracks" in value && Array.isArray(value.tracks)
    && value.tracks.every((track: unknown) => typeof track === "object" && track !== null && "id" in track && isBgmId(track.id));
}
