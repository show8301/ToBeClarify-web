"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useBgm } from "@/components/bgm/BgmProvider";
import type { BgmSettings, PlaybackMode, StartupMode } from "@/components/bgm/types";
import { AdminButton, AdminDialog, AdminField, AdminPage, AdminPanel, AdminToggle } from "@/features/admin/shared/AdminShared.jsx";
import { bgmAdminApi } from "./api";
import type { BgmAdminSettings, BgmTrack } from "./api";
import { BgmTrackLibrary } from "./BgmTrackLibrary";
import { readDuration, useBgmPreview } from "./useBgmPreview";

type TrackAction =
  | { kind: "upload"; file: File; name: string }
  | { kind: "rename"; track: BgmTrack; name: string }
  | { kind: "delete"; track: BgmTrack };

function describeError(error: unknown) {
  return error instanceof Error ? error.message : "操作失敗，請稍後再試。";
}

export function AdminBgmPage() {
  const { refresh } = useBgm();
  const [saved, setSaved] = useState<BgmAdminSettings | null>(null);
  const [draft, setDraft] = useState<BgmAdminSettings | null>(null);
  const [tracks, setTracks] = useState<BgmTrack[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<TrackAction | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [selectedTrack, setSelectedTrack] = useState("");
  const mutation = useRef<AbortController | null>(null);
  const uploadField = useRef<HTMLInputElement | null>(null);
  const preview = useBgmPreview(setError);

  useEffect(() => {
    const request = new AbortController();
    void Promise.all([bgmAdminApi.settings(request.signal), bgmAdminApi.tracks(request.signal)])
      .then(([settings, library]) => {
        if (request.signal.aborted) return;
        setSaved(settings);
        setDraft(settings);
        setTracks(library);
      })
      .catch(error => {
        if (!request.signal.aborted) setError(describeError(error));
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [loadAttempt]);

  useEffect(() => () => mutation.current?.abort(), []);

  const run = async (action: (signal: AbortSignal) => Promise<void>, handleError: (message: string) => void = setError) => {
    if (mutation.current) return;
    const request = new AbortController();
    mutation.current = request;
    setBusy(true);
    setError("");
    setDialogError("");
    setMessage("");
    try {
      await action(request.signal);
    } catch (error) {
      if (!request.signal.aborted) handleError(describeError(error));
    } finally {
      if (!request.signal.aborted) {
        mutation.current = null;
        setBusy(false);
      }
    }
  };

  const updateSettings = (patch: Partial<BgmSettings>) => {
    setDraft(current => current && ({ ...current, settings: { ...current.settings, ...patch } }));
  };
  const updateOrder = (trackIds: string[]) => setDraft(current => current && ({ ...current, trackIds }));

  const showDialog = (detail: TrackAction) => {
    setDialogError("");
    setDialog(detail);
  };

  async function save() {
    if (!draft) return;
    await run(async signal => {
      const result = await bgmAdminApi.save(draft, signal);
      if (signal.aborted) return;
      setSaved(result);
      setDraft(result);
      setMessage("已儲存播放設定與清單。");
      void refresh();
    });
  }

  async function submitTrack(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await run(async signal => {
      switch (dialog.kind) {
        case "upload": {
          const duration = await readDuration(dialog.file, signal).catch(() => null);
          const track = await bgmAdminApi.upload(dialog.file, dialog.name.trim(), duration, signal);
          if (signal.aborted) return;
          setTracks(current => [track, ...current]);
          setMessage("已上傳音樂，可加入播放清單。");
          break;
        }
        case "rename": {
          const track = await bgmAdminApi.rename(dialog.track.id, dialog.name.trim(), signal);
          if (signal.aborted) return;
          setTracks(current => current.map(item => item.id === track.id ? track : item));
          void refresh();
          setMessage("已更新音樂名稱。");
          break;
        }
        case "delete": {
          const { id } = dialog.track;
          await bgmAdminApi.delete(id, signal);
          if (signal.aborted) return;
          if (preview.previewId === id) preview.stop();
          setTracks(current => current.filter(item => item.id !== id));
          setDraft(current => current && ({ ...current, trackIds: current.trackIds.filter(trackId => trackId !== id) }));
          setMessage("已刪除音樂。");
          break;
        }
      }
      setDialog(null);
    }, setDialogError);
  }

  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const selectable = tracks.filter(track => !draft?.trackIds.includes(track.id));
  const canSave = Boolean(draft && dirty && !busy && (!draft.settings.isEnabled || draft.trackIds.length));

  function move(index: number, offset: number) {
    if (!draft) return;
    const order = [...draft.trackIds];
    const target = index + offset;
    [order[index], order[target]] = [order[target], order[index]];
    updateOrder(order);
  }

  return (
    <AdminPage title="音樂播放" description="管理網站背景音樂及播放清單。">
      {loading && <p role="status">載入音樂設定中…</p>}
      {error && <p className="adminFormError" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {!draft && !loading && <AdminButton variant="secondary" onClick={() => {
        setLoading(true);
        setError("");
        setLoadAttempt(current => current + 1);
      }}>重新載入</AdminButton>}
      {draft && saved && <div className="adminBgmWorkspace">
        <AdminPanel title="網站 BGM" description="此頁儲存的設定適用全站。側欄播放控制只影響自己的後台分頁。">
          <AdminToggle checked={draft.settings.isEnabled} onChange={(isEnabled: boolean) => updateSettings({ isEnabled })}
            label="啟用網站背景音樂" ariaLabel="啟用網站背景音樂" disabled={busy} />
          {draft.settings.isEnabled && draft.trackIds.length === 0 && <p role="status">加入至少一首曲目後即可儲存。</p>}
        </AdminPanel>
        <AdminPanel title="播放設定">
          <div className="adminBgmSettings">
            <AdminField label="播放模式">
              <select value={draft.settings.playbackMode} disabled={busy}
                onChange={event => updateSettings({ playbackMode: event.currentTarget.value as PlaybackMode })}>
                <option value="sequential">依序循環播放</option>
                <option value="shuffle">隨機循環播放</option>
                <option value="single">單曲循環播放</option>
              </select>
            </AdminField>
            <AdminField label="初始播放方式">
              <select value={draft.settings.startupMode} disabled={busy}
                onChange={event => updateSettings({ startupMode: event.currentTarget.value as StartupMode })}>
                <option value="manual">手動播放</option>
                <option value="auto">嘗試自動播放</option>
              </select>
            </AdminField>
            <AdminField label={`預設音量 ${draft.settings.defaultVolume}%`} hint="使用者調整過音量時，會使用個人設定。">
              <input type="range" min={0} max={100} step={5} value={draft.settings.defaultVolume} disabled={busy}
                onChange={event => updateSettings({ defaultVolume: event.currentTarget.valueAsNumber })} />
            </AdminField>
          </div>
        </AdminPanel>
        <AdminPanel title="播放清單" description={draft.settings.playbackMode === "single" ? "單曲循環會使用清單第一首。" : undefined}>
          <div className="adminBgmPlaylistPicker">
            <AdminField label="從音樂庫選擇">
              <select value={selectable.some(track => track.id === selectedTrack) ? selectedTrack : ""} disabled={busy || !selectable.length}
                onChange={event => setSelectedTrack(event.currentTarget.value)}>
                <option value="">{selectable.length ? "選擇曲目" : "沒有可加入的曲目"}</option>
                {selectable.map(track => <option key={track.id} value={track.id}>{track.displayName}</option>)}
              </select>
            </AdminField>
            <AdminButton disabled={busy || !selectable.some(track => track.id === selectedTrack)} onClick={() => {
              updateOrder([...draft.trackIds, selectedTrack]);
              setSelectedTrack("");
            }}>加入清單</AdminButton>
          </div>
          {draft.trackIds.length ? <ol className="adminBgmPlaylist">
            {draft.trackIds.map((id, index) => {
              const name = tracks.find(track => track.id === id)?.displayName ?? "曲目已無法使用";
              return <li key={id}>
                <span>{name}</span>
                <div className="adminBgmActions">
                  <AdminButton variant="ghost" disabled={busy || index === 0} aria-label={`上移 ${name}`} onClick={() => move(index, -1)}>上移</AdminButton>
                  <AdminButton variant="ghost" disabled={busy || index === draft.trackIds.length - 1} aria-label={`下移 ${name}`} onClick={() => move(index, 1)}>下移</AdminButton>
                  <AdminButton variant="danger" disabled={busy} aria-label={`將 ${name} 移出播放清單`} onClick={() => updateOrder(draft.trackIds.filter(trackId => trackId !== id))}>移除</AdminButton>
                </div>
              </li>;
            })}
          </ol> : <p>播放清單目前沒有曲目。</p>}
        </AdminPanel>
        <BgmTrackLibrary tracks={tracks} savedTrackIds={saved.trackIds} busy={busy} previewId={preview.previewId}
          previewLoading={preview.isLoading} uploadField={uploadField} onPreview={preview.toggle}
          onUpload={file => showDialog({ kind: "upload", file, name: file.name.replace(/\.[^.]+$/, "").slice(0, 160) })}
          onRename={track => showDialog({ kind: "rename", track, name: track.displayName })}
          onDelete={track => showDialog({ kind: "delete", track })} />
        <div className="adminBgmActions adminBgmSave">
          <AdminButton variant="ghost" disabled={busy || !dirty} onClick={() => {
            setDraft(saved);
            setError("");
          }}>放棄變更</AdminButton>
          <AdminButton disabled={!canSave} onClick={() => void save()}>儲存設定</AdminButton>
        </div>
      </div>}
      {dialog && <AdminDialog open title={dialog.kind === "upload" ? "上傳音樂" : dialog.kind === "rename" ? "重新命名" : "刪除音樂"}
        closeDisabled={busy} onClose={() => { if (!busy) setDialog(null); }}
        finalFocus={dialog.kind === "upload" ? uploadField : undefined}
        actions={<>
          <AdminButton variant="ghost" disabled={busy} onClick={() => setDialog(null)}>取消</AdminButton>
          <AdminButton type="submit" form="admin-bgm-track-form" variant={dialog.kind === "delete" ? "danger" : "primary"}
            busy={busy} disabled={dialog.kind !== "delete" && !dialog.name.trim()}>
            {dialog.kind === "upload" ? "上傳" : dialog.kind === "rename" ? "儲存名稱" : "確認刪除"}
          </AdminButton>
        </>}>
        <form id="admin-bgm-track-form" onSubmit={event => void submitTrack(event)}>
          {dialog.kind === "delete" ? <p>要刪除「{dialog.track.displayName}」嗎？</p> : (
            <AdminField label="音樂名稱" required>
              <input required maxLength={160} value={dialog.name} disabled={busy}
                onChange={event => setDialog({ ...dialog, name: event.currentTarget.value })} />
            </AdminField>
          )}
          {dialogError && <p className="adminFormError" role="alert">{dialogError}</p>}
        </form>
      </AdminDialog>}
    </AdminPage>
  );
}
