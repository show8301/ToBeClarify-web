import type { EventBlock, EventContent, EventLine, EventStatus } from "./types";

export const themes = {
  dream: "清醒夢",
  christmas: "聖誕節",
  rose: "情人節",
  night: "萬聖節",
  gold: "週年慶",
};

export const blockNames = { rules: "參加辦法", prizes: "活動獎勵", bonus: "加碼活動", text: "補充說明" };
export const phases = { scheduled: "活動特刊", upcoming: "即將登場", live: "活動進行中", ended: "活動回顧" };

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStatus(value: unknown): value is EventStatus {
  return record(value) && typeof value.phase === "string" && Object.hasOwn(phases, value.phase)
    && typeof value.serverTime === "string" && Number.isFinite(Date.parse(value.serverTime))
    && (value.nextChangeAt === null || (typeof value.nextChangeAt === "string" && Number.isFinite(Date.parse(value.nextChangeAt))));
}

export function httpsLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !value.includes("\\") ? url.href : "";
  } catch {
    return "";
  }
}

function isLine(line: unknown): line is EventLine {
  return record(line) && typeof line.id === "string" && typeof line.label === "string" && typeof line.text === "string";
}

function isBlock(block: unknown): block is EventBlock {
  return record(block) && typeof block.id === "string" && typeof block.kind === "string"
    && Object.hasOwn(blockNames, block.kind) && typeof block.title === "string"
    && Array.isArray(block.lines) && block.lines.every(isLine);
}

export function parseContent(value: unknown): EventContent {
  if (!record(value) || typeof value.theme !== "string" || !Object.hasOwn(themes, value.theme)
      || !Array.isArray(value.blocks) || !value.blocks.every(isBlock)
      || (value.startsAt != null && (typeof value.startsAt !== "string" || !Number.isFinite(Date.parse(value.startsAt))))) {
    throw new Error("無法讀取活動特刊，請重新載入。");
  }
  const field = (v: unknown) => {
    if (v == null) return "";
    if (typeof v !== "string") throw new Error("活動欄位格式錯誤。");
    return v;
  };
  return {
    theme: value.theme as keyof typeof themes, headline: field(value.headline),
    startsAt: value.startsAt ?? null, capacity: field(value.capacity), location: field(value.location),
    actionLabel: field(value.actionLabel), actionUrl: field(value.actionUrl), blocks: value.blocks,
  };
}

export function eventPeriod(text: string, start?: string | null, end?: string | null) {
  const label = text.trim();
  if (label) return label.replace(/^(\d{4}\/\d{1,2}\/\d{1,2})\s*-\s*\1$/, "$1");
  if (!start) return "";
  const format = (value: string) => new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(value));
  const first = format(start);
  if (!end) return first;
  const last = format(end);
  return first + " – " + (first.slice(0, 10) === last.slice(0, 10) ? last.slice(11) : last);
}
