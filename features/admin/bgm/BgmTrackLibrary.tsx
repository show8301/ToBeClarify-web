"use client";

import { useState } from "react";
import type { RefObject } from "react";
import { AdminButton, AdminPanel } from "@/features/admin/shared/AdminShared.jsx";
import type { BgmTrack } from "./api";

type Props = {
  tracks: BgmTrack[];
  savedTrackIds: string[];
  busy: boolean;
  previewId: string | null;
  previewLoading: boolean;
  uploadField: RefObject<HTMLInputElement | null>;
  onUpload: (file: File) => void;
  onPreview: (id: string) => void;
  onRename: (track: BgmTrack) => void;
  onDelete: (track: BgmTrack) => void;
};

function formatDuration(duration: number | null) {
  if (duration === null) return "未知";
  const seconds = Math.floor(duration);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function BgmTrackLibrary({ tracks, savedTrackIds, busy, previewId, previewLoading, uploadField, onUpload, onPreview, onRename, onDelete }: Props) {
  const [search, setSearch] = useState("");
  const filtered = tracks.filter(track => track.displayName.toLocaleLowerCase("zh-TW").includes(search.trim().toLocaleLowerCase("zh-TW")));

  return (
    <AdminPanel title="音樂庫" description="建議上傳 MP3，供網站播放或在此試聽。">
      <div className="adminBgmLibraryControls">
        <label className="adminField">
          <span>搜尋音樂</span>
          <input type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} />
        </label>
        <label className="adminField">
          <span>上傳音樂</span>
          <input ref={uploadField} type="file" accept="audio/*,.mp3" disabled={busy} onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) onUpload(file);
          }} />
        </label>
      </div>
      {filtered.length === 0 ? <p>{tracks.length ? "找不到符合的音樂。" : "音樂庫目前沒有曲目。"}</p> : (
        <table className="adminBgmTrackTable">
          <thead><tr><th scope="col">音樂名稱</th><th scope="col">時長</th><th scope="col">操作</th></tr></thead>
          <tbody>
            {filtered.map(track => {
              const inUse = savedTrackIds.includes(track.id);
              const previewing = previewId === track.id;
              return (
                <tr key={track.id}>
                  <th scope="row">{track.displayName}{inUse && <small>播放清單使用中</small>}</th>
                  <td>{formatDuration(track.durationSeconds)}</td>
                  <td>
                    <div className="adminBgmActions">
                      <AdminButton variant="secondary" aria-label={`${previewing ? "停止試聽" : "試聽"} ${track.displayName}`}
                        onClick={() => onPreview(track.id)}>{previewing ? previewLoading ? "取消載入" : "停止試聽" : "試聽"}</AdminButton>
                      <AdminButton variant="ghost" disabled={busy} aria-label={`重新命名 ${track.displayName}`}
                        onClick={() => onRename(track)}>重新命名</AdminButton>
                      <AdminButton variant="danger" disabled={busy || inUse} aria-label={`刪除 ${track.displayName}`}
                        onClick={() => onDelete(track)}>刪除</AdminButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </AdminPanel>
  );
}
