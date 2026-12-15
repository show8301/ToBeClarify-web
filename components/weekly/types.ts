import type { blockNames, phases, themes } from "./presentation";

export type EventStatus = {
  phase: keyof typeof phases;
  nextChangeAt: string | null;
  serverTime: string;
};

export type EventLine = { id: string; label: string; text: string };
export type EventBlock = {
  id: string;
  kind: keyof typeof blockNames;
  title: string;
  lines: EventLine[];
};

export type EventContent = {
  theme: keyof typeof themes;
  headline: string;
  location: string;
  capacity: string;
  startsAt: string | null;
  actionLabel: string;
  actionUrl: string;
  blocks: EventBlock[];
};
