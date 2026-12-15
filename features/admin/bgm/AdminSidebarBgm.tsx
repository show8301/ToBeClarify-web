"use client";

import { useEffect, useState } from "react";
import { BgmControls } from "@/components/bgm/BgmControls";
import { useBgm } from "@/components/bgm/BgmProvider";
import { bgmAdminApi } from "./api";

export function AdminSidebarBgm() {
  const { available, trackId, tracks, suspended, status } = useBgm();
  const [titles, setTitles] = useState<Map<string, string> | null>(null);

  // Only the signed-in music library provides names. Reuse them across skips.
  useEffect(() => {
    if (!available) return;
    const request = new AbortController();
    void bgmAdminApi.tracks(request.signal).then(library => {
      if (!request.signal.aborted) setTitles(new Map(library.map(track => [track.id, track.displayName])));
    }).catch(() => {
      if (!request.signal.aborted) setTitles(current => current ?? new Map());
    });
    return () => request.abort();
  }, [available, tracks]);

  if (!available || !trackId) return null;
  const title = titles?.get(trackId) || (titles ? "無法取得曲名" : "讀取曲名中…");
  return (
    <div className="adminSidebarBgm">
      <BgmControls trackTitle={suspended ? "試聽中，背景音樂已暫停" : status === "error" ? "目前曲目無法播放" : title} />
    </div>
  );
}
