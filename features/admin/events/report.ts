import { adminApi } from "../api/client.js";
import { newId, splitParagraphs } from "../shared/AdminShared.jsx";
import { httpsLink, parseContent, record } from "@/components/weekly/presentation";
import type { EventContent } from "@/components/weekly/types";

export type Photo = {
  id: string; mediaId: string; imageUrl: string; file?: File; title: string;
  caption: string; shotAt: string | null; isPublished: boolean;
};
export type Content = EventContent & { version: 1; enabled: boolean };
export type Report = {
  id: string; albumTitle: string; albumDescription: string; periodText: string; endsAt: string;
  coverImageUrl: string; coverMediaId: string; coverFile?: File; detailText: string;
  originalDetails?: string;
  items: Photo[]; sortOrder: number; isPublished: boolean; onHome: boolean;
  eventContent: Content;
};

export function createReport(sortOrder: number): Report {
  return {
    id: newId(), albumTitle: "", albumDescription: "", periodText: "", endsAt: "",
    coverImageUrl: "", coverMediaId: "", detailText: "", items: [], sortOrder,
    isPublished: false, onHome: false, eventContent: {
      version: 1, enabled: false, headline: "", location: "", capacity: "", theme: "dream",
      startsAt: null, actionUrl: "", actionLabel: "", blocks: [],
    },
  };
}

function text(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string") throw new Error("週報欄位格式錯誤。");
  return value;
}

function paragraphs(raw: string) {
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value) && value.every((line) => typeof line === "string")) return value.join("\n\n");
  } catch {
    // Legacy reports may contain plain text.
  }
  return raw;
}

export function parseReport(raw: unknown): Report {
  if (!record(raw) || !text(raw.id) || !Array.isArray(raw.items) || typeof raw.isPublished !== "boolean"
      || typeof raw.sortOrder !== "number" || typeof raw.onHome !== "boolean") {
    throw new Error("目前 API 尚未提供新版週報資料，請確認版本後重新載入。");
  }
  const report = createReport(raw.sortOrder);
  const event = raw.eventContent;
  if (event != null) {
    if (!record(event) || event.version !== 1 || typeof event.enabled !== "boolean") throw new Error("不支援的特刊版本。");
    report.eventContent = { ...parseContent(event), version: 1, enabled: event.enabled };
  }
  return {
    ...report, id: text(raw.id), albumTitle: text(raw.albumTitle), albumDescription: text(raw.albumDescription),
    periodText: text(raw.periodText), endsAt: text(raw.endsAt), coverMediaId: text(raw.coverMediaId),
    coverImageUrl: text(raw.coverImageUrl), originalDetails: text(raw.detailContent), detailText: paragraphs(text(raw.detailContent)),
    isPublished: raw.isPublished, onHome: raw.onHome,
    items: raw.items.map((item: unknown) => {
      if (!record(item) || typeof item.isPublished !== "boolean" || !text(item.id)) throw new Error("相片格式錯誤。");
      return {
        id: text(item.id), mediaId: text(item.mediaId), imageUrl: text(item.imageUrl),
        shotAt: text(item.shotAt) || null, title: text(item.title), caption: text(item.caption), isPublished: item.isPublished,
      };
    }),
  };
}

async function upload(file: File, signal: AbortSignal) {
  const media: unknown = await adminApi.uploadMedia(file, "gallery", signal);
  if (!record(media) || typeof media.id !== "string" || !media.id) throw new Error("圖片上傳失敗。");
  return media.id;
}

export async function saveReport(report: Report, original: Report | undefined, signal: AbortSignal) {
  const event = report.eventContent;
  if (!report.albumTitle.trim()) throw new Error("請填寫週報標題。");
  if (event.enabled && event.actionUrl.trim() && !httpsLink(event.actionUrl)) throw new Error("活動連結請填寫 HTTPS 網址。");
  if (event.enabled && event.startsAt && report.endsAt && Date.parse(event.startsAt) >= Date.parse(report.endsAt)) {
    throw new Error("活動結束時間必須晚於開始時間。");
  }
  if (report.items.some((item) => !item.file && !item.mediaId)) throw new Error("請補齊相簿照片或移除空白項目。");
  const coverMediaId = report.coverFile ? await upload(report.coverFile, signal) : report.coverMediaId || null;
  const items = [];
  for (const [index, item] of report.items.entries()) {
    items.push({
      id: item.id.startsWith("local-") ? null : item.id,
      mediaId: item.file ? await upload(item.file, signal) : item.mediaId,
      title: item.title || null, caption: item.caption || null, shotAt: item.shotAt,
      sortOrder: index, isPublished: item.isPublished,
    });
  }
  const body = {
    albumTitle: report.albumTitle.trim(), albumDescription: report.albumDescription || null,
    periodText: report.periodText || null, endsAt: report.endsAt || null,
    coverMediaId, items, sortOrder: report.sortOrder, isPublished: report.isPublished,
    onHome: report.isPublished && report.onHome !== (original?.onHome ?? false) ? report.onHome : null,
    detailContent: original && original.detailText === report.detailText
      ? original.originalDetails || null : JSON.stringify(splitParagraphs(report.detailText)),
    eventContent: { ...event, startsAt: event.startsAt || null, actionUrl: event.actionUrl.trim() },
  };
  return parseReport(await adminApi.saveGalleryAlbum(original?.id ?? null, body, signal));
}
