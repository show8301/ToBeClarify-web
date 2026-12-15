import type { GalleryAlbum, GalleryAlbumSummary, HomeCarousel } from "@/features/site/types";
import { photoSources } from "@/components/media/photoSources";
import { isStatus, parseContent, record } from "./presentation";

function stringValue(value: unknown, required = false): string {
  if (value == null && !required) return "";
  if (typeof value !== "string" || (required && !value.trim())) throw new Error("週報資料格式錯誤");
  return value;
}

function status(value: unknown) {
  if (value == null) return null;
  if (!isStatus(value)) throw new Error("無法讀取活動時間");
  return value;
}

export function parseSummary(item: unknown): GalleryAlbumSummary {
  if (!record(item)) throw new Error("無法讀取週報");
  const endsAt = stringValue(item.endsAt);
  if (endsAt && !Number.isFinite(Date.parse(endsAt))) throw new Error("結束時間格式不符");
  return {
    id: stringValue(item.id, true), albumTitle: stringValue(item.albumTitle, true),
    albumDescription: stringValue(item.albumDescription), periodText: stringValue(item.periodText),
    coverImageUrl: stringValue(item.coverImageUrl), endsAt, eventStatus: status(item.eventStatus),
    photoCount: typeof item.photoCount === "number" && Number.isInteger(item.photoCount) && item.photoCount >= 0
      ? item.photoCount : undefined,
  };
}

export function parseAlbum(item: unknown): GalleryAlbum {
  if (!record(item) || !Array.isArray(item.items) || !Array.isArray(item.details)) throw new Error("無法讀取活動內容");
  return {
    ...parseSummary(item),
    details: item.details.map((text: unknown) => stringValue(text)),
    eventContent: item.eventContent == null ? null : parseContent(item.eventContent),
    items: item.items.map((photo: unknown) => {
      if (!record(photo)) throw new Error("照片格式錯誤");
      const imageUrl = stringValue(photo.imageUrl);
      return {
        id: stringValue(photo.id, true), imageUrl,
        sources: photoSources(imageUrl, photo.sources),
        thumbnailUrl: stringValue(photo.thumbnailUrl), title: stringValue(photo.title),
        caption: stringValue(photo.caption), shotAt: stringValue(photo.shotAt),
      };
    }),
  };
}

export function parseCarousels(value: unknown): HomeCarousel[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (!record(item) || item.albumExists !== true || typeof item.albumId !== "string" || !item.albumId) return [];
    return [{
      id: stringValue(item.id, true), albumId: item.albumId, title: stringValue(item.title),
      summary: stringValue(item.summary), eventTime: stringValue(item.eventTime), albumExists: true,
      ctaLabel: stringValue(item.ctaLabel) || "查看活動", imageUrl: stringValue(item.imageUrl),
      eventStatus: status(item.eventStatus),
    }];
  });
}
