import { useCallback, useEffect, useState } from "react";
import { parseAlbum, parseSummary } from "@/components/weekly/data";
import { record } from "@/components/weekly/presentation";
import type { GalleryAlbum, GalleryAlbumSummary } from "@/features/site/types";

const REFRESH_MS = 60_000;
const REQUEST_MS = 5000;

async function readPublic(id: string | null, signal: AbortSignal) {
  const query = id ? "?" + new URLSearchParams({ id }) : "";
  const response = await fetch("/api/public/gallery-albums" + query, {
    cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_MS)]),
  });
  if (response.status === 404) throw new Error("這一期週報已下架。");
  if (!response.ok) throw new Error("暫時無法載入週報。");
  const payload: unknown = await response.json();
  if (!record(payload) || payload.success !== true) throw new Error("週報回應格式錯誤。");
  return payload.data;
}

export function useGallery(initial: GalleryAlbumSummary[] | null, detail: GalleryAlbum | null, initialId?: string) {
  const [albums, setAlbums] = useState(initial);
  const [selected, setSelected] = useState(detail);
  const [requested, setRequested] = useState(initialId ?? detail?.id ?? null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const select = useCallback((id: string | null) => {
    setError("");
    setSelected((current) => current?.id === id ? current : null);
    setRequested(id);
    setRetry((count) => count + 1);
  }, []);

  useEffect(() => {
    let timer: number;
    let active: AbortController | undefined;
    const refresh = async () => {
      window.clearTimeout(timer);
      active?.abort();
      const controller = new AbortController();
      active = controller;
      const { signal } = controller;
      let delay = REFRESH_MS;
      const list = readPublic(null, signal).then((value) => {
        if (!Array.isArray(value)) throw new Error("無法讀取週報列表");
        const next = value.map(parseSummary);
        if (signal.aborted) return;
        for (const { eventStatus } of next) {
          if (eventStatus?.nextChangeAt) {
            delay = Math.min(delay, Math.max(1000, Date.parse(eventStatus.nextChangeAt) - Date.parse(eventStatus.serverTime)));
          }
        }
        setAlbums(next);
      }).catch(() => { if (!signal.aborted) setAlbums(null); });
      const item = requested ? readPublic(requested, signal).then((value) => {
        const next = parseAlbum(value);
        if (signal.aborted) return;
        if (next.id !== requested) throw new Error("週報資料不一致，請重試。");
        setSelected(next);
        setError("");
      }).catch((reason: unknown) => {
        if (signal.aborted) return;
        setSelected(null);
        setError(reason instanceof Error ? reason.message : "無法讀取活動。");
      }) : null;
      await Promise.all([list, item]);
      if (!signal.aborted) timer = window.setTimeout(refresh, delay);
    };
    const visible = () => { if (!document.hidden) void refresh(); };
    if (retry === 0 && initial && (!requested || detail)) {
      const changes = initial.flatMap(({ eventStatus: status }) => status?.nextChangeAt
        ? [Date.parse(status.nextChangeAt) - Date.parse(status.serverTime)] : []);
      timer = window.setTimeout(refresh, Math.max(1000, Math.min(REFRESH_MS, ...changes)));
    } else {
      void refresh();
    }
    document.addEventListener("visibilitychange", visible);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.clearTimeout(timer);
      active?.abort();
    };
  }, [requested, retry, initial, detail]);
  return { albums: albums ?? [], unavailable: albums === null, selected, requested, select, error };
}
