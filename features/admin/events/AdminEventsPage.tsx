import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi } from "../api/client.js";
import { AdminButton, AdminDialog, AdminDragList, AdminPage, AdminPanel } from "../shared/AdminShared.jsx";
import { createReport, parseReport, saveReport } from "./report";
import type { Report } from "./report";
import { ReportEditor } from "./ReportEditor";

function message(reason: unknown) {
  return reason instanceof Error ? reason.message : "操作失敗，請稍後重試。";
}

async function readReports(signal: AbortSignal) {
  const data: unknown = await adminApi.getGalleryAlbums(signal);
  if (!Array.isArray(data)) throw new Error("無法讀取週報清單。");
  return data.map(parseReport);
}

export function AdminEventsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [draft, setDraft] = useState<Report | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const active = useRef<AbortController | null>(null);

  const run = useCallback(async (job: (signal: AbortSignal) => Promise<void>) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setNotice("");
    try {
      await job(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setNotice(message(error));
    } finally {
      if (active.current === controller) {
        setBusy(false);
        active.current = null;
      }
    }
  }, []);

  const load = () => run(async (signal) => {
    const rows = await readReports(signal);
    if (signal.aborted) return;
    setReports(rows);
    setDirty(false);
    setFailed(false);
  });

  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    readReports(controller.signal).then((rows) => {
      if (!controller.signal.aborted) setReports(rows);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setFailed(true);
        setNotice(message(reason));
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        active.current = null;
        setBusy(false);
      }
    });
    return () => {
      controller.abort();
      active.current?.abort();
      active.current = null;
    };
  }, [readReports]);

  const original = reports.find((report) => report.id === draft?.id);
  const edit = (report: Report) => {
    if (busy || dirty) return;
    setNotice("");
    setDraft(report);
  };
  const close = () => {
    if (!busy) {
      setDraft(null);
      setNotice("");
    }
  };
  const save = () => run(async (signal) => {
    if (!draft) return;
    const saved = await saveReport(draft, original, signal);
    if (signal.aborted) return;
    setReports((list) => original ? list.map((row) => row.id === saved.id ? saved : row) : [...list, saved]);
    setNotice("週報已儲存。");
    setDraft(null);
  });
  const remove = () => {
    if (!original || !window.confirm(`確定刪除「${original.albumTitle}」及其首頁輪播？`)) return;
    void run(async (signal) => {
      const removed: unknown = await adminApi.deleteGalleryAlbum(original.id, signal);
      if (signal.aborted) return;
      if (removed !== true) throw new Error("無法確認刪除結果，請重新載入。");
      setReports((list) => list.filter((row) => row.id !== original.id));
      setDraft(null);
      setNotice("週報已刪除。");
    });
  };
  const sort = () => run(async (signal) => {
    const saved: unknown = await adminApi.sortGalleryAlbums(reports.map((row) => row.id), signal);
    if (signal.aborted) return;
    if (saved !== true) throw new Error("無法確認排序結果，請重新載入。");
    setDirty(false);
    setNotice("週報順序已儲存。");
  });

  return (
    <AdminPage eyebrow="Eorzea Weekly · Gallery" title="活動頁設定"
      description="管理一般週報與活動特刊，拖曳調整公開列表順序。"
      actions={<>
        <AdminButton variant="secondary" disabled={busy || dirty || failed}
          onClick={() => edit(createReport(Math.max(-1, ...reports.map((row) => row.sortOrder)) + 1))}>新增週報</AdminButton>
        {dirty && <AdminButton variant="ghost" disabled={busy} onClick={load}>還原順序</AdminButton>}
        <AdminButton disabled={busy || !dirty} onClick={sort}>儲存週報順序</AdminButton>
      </>}>
      {!draft && notice && <div className="adminNotice" role="status">{notice}</div>}
      {failed && !busy && <AdminButton onClick={load}>重新載入</AdminButton>}
      {!failed && <AdminPanel title="週報列表" description={dirty ? "請先儲存或還原順序，再編輯週報。" : undefined}>
        <AdminDragList items={reports} canDrag={!busy} onReorder={(rows: Report[]) => { setReports(rows); setDirty(true); }}
          onItemClick={edit} emptyText={busy ? "讀取週報中…" : "還沒有週報。"}
          renderItem={(row: Report) => <>
            <div className="adminDragCardWithImage">
              {row.coverImageUrl && <img src={row.coverImageUrl} alt="" />}
              <div>
                <strong>{row.albumTitle}</strong>
                <small>{row.eventContent.enabled ? "活動特刊" : "一般週報"} · {row.periodText || "未設定期間"} · 公開照片 {row.items.filter((p) => p.isPublished).length} 張</small>
              </div>
            </div>
            <div className="adminDragCardMeta">
              <em>{row.isPublished ? row.onHome ? "公開 · 首頁輪播" : "公開" : "草稿"}</em>
              <AdminButton variant="ghost" disabled={busy || dirty} onClick={() => edit(row)}>編輯</AdminButton>
            </div>
          </>} />
      </AdminPanel>}
      <AdminDialog open={!!draft} className="event-dialog" title={original ? `編輯週報 · ${original.albumTitle}` : "新增週報"}
        closeDisabled={busy} onClose={close}
        actions={<>
          {original && <AdminButton variant="danger" onClick={remove} disabled={busy}>刪除週報</AdminButton>}
          <span className="adminDialogActionSpacer" />
          <AdminButton variant="ghost" disabled={busy} onClick={close}>取消</AdminButton>
          <AdminButton onClick={save} busy={busy} busyLabel="處理中…">
            {draft?.isPublished ? original?.isPublished ? "儲存並更新公開頁" : "公開週報" : original?.isPublished ? "取消公開並儲存" : "儲存草稿"}
          </AdminButton>
        </>}>
        {notice && <div className="adminNotice" role="alert">{notice}</div>}
        {draft && <fieldset disabled={busy} className="event-fields">
          <ReportEditor report={draft} update={(patch) => setDraft((current) => current && { ...current, ...patch })} />
        </fieldset>}
      </AdminDialog>
    </AdminPage>
  );
}
