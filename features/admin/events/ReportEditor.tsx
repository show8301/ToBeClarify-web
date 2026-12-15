import { useEffect, useState } from "react";
import { ReportStory } from "@/components/weekly/ReportStory";
import { themes } from "@/components/weekly/presentation";
import { AdminHelp } from "../shared/AdminHelp";
import { AdminButton, AdminDragList, AdminField, AdminImagePicker, AdminToggle, newId, splitParagraphs } from "../shared/AdminShared.jsx";
import { BlockEditor } from "./BlockEditor";
import type { Content, Photo, Report } from "./report";

type Props = { report: Report; update: (changes: Partial<Report>) => void };
type ImageProps = { file?: File; src: string; alt: string };

function usePreviewUrl(file: File | undefined, fallback: string) {
  const [image, setImage] = useState<{ source: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImage({ source: file, url: reader.result });
    };
    reader.readAsDataURL(file);
    return () => { reader.onload = null; reader.abort(); };
  }, [file]);
  return file ? (image?.source === file ? image.url : "") : fallback;
}

function Thumbnail({ file, src, alt }: ImageProps) {
  const url = usePreviewUrl(file, src);
  return url ? <img src={url} alt={alt} /> : null;
}

function taiwan(value: string | null) {
  if (!value) return "";
  return /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + "+08:00";
}

function Preview({ report }: { report: Report }) {
  const [mobile, setMobile] = useState(false);
  const [time, setTime] = useState("");
  const cover = usePreviewUrl(report.coverFile, report.coverImageUrl);
  const content = report.eventContent;
  const start = taiwan(content.startsAt);
  const end = taiwan(report.endsAt);
  const [now] = useState(() => Date.now());
  const when = time ? Date.parse(taiwan(time)) : now;
  const phase = end && when >= Date.parse(end) ? "ended" : !start ? "scheduled"
    : when >= Date.parse(start) ? "live" : "upcoming";
  const photos = report.items.filter((item) => item.isPublished && (item.file || item.imageUrl));
  return (
    <div className="event-preview">
      <div className="event-tools">
        <AdminButton variant={mobile ? "ghost" : "primary"} onClick={() => setMobile(false)}>桌機</AdminButton>
        <AdminButton variant={mobile ? "primary" : "ghost"} onClick={() => setMobile(true)}>手機</AdminButton>
        {content.enabled && <AdminField label="模擬時間（台灣）">
          <input type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} />
        </AdminField>}
      </div>
      <p>預覽使用尚未儲存的內容，外部連結已停用。只顯示設為公開的照片。</p>
      <div className="event-preview-frame" data-mobile={mobile}>
        <ReportStory title={report.albumTitle || "未命名週報"} summary={report.albumDescription}
          cover={cover} period={report.periodText} end={end} details={splitParagraphs(report.detailText)}
          content={content.enabled ? { ...content, startsAt: start } : null}
          phase={content.enabled ? phase : undefined} photos={photos.length} preview />
        <div className="event-thumbs">
          {photos.map((photo) => <Thumbnail key={photo.id} file={photo.file} src={photo.imageUrl} alt={photo.title} />)}
        </div>
      </div>
    </div>
  );
}

function Photos({ report, update }: Props) {
  const items = report.items;
  const [active, setActive] = useState("");
  const add = () => {
    const id = newId();
    update({ items: [...items, { id, mediaId: "", imageUrl: "", title: "", caption: "", shotAt: null, isPublished: true }] });
    setActive(id);
  };
  return (
    <>
      <AdminButton variant="secondary" onClick={add}>＋ 新增內頁圖片</AdminButton>
      <AdminDragList items={items} onReorder={(next: Photo[]) => update({ items: next })} onItemClick={undefined}
        emptyText="尚未加入照片。活動內容可先公開，之後再補上花絮。"
        renderItem={(photo: Photo) => {
          const change = (patch: Partial<Photo>) => update({ items: items.map((item) => item === photo ? { ...item, ...patch } : item) });
          return (
            <div className="event-block">
              <div className="event-tools">
                <Thumbnail src={photo.imageUrl} file={photo.file} alt="" />
                <strong>{photo.title || "未命名照片"} · {photo.isPublished ? "公開" : "隱藏"}</strong>
                <AdminButton variant="ghost" onClick={() => setActive(active === photo.id ? "" : photo.id)}>
                  {active === photo.id ? "收合" : "編輯"}
                </AdminButton>
                <AdminButton variant="danger" onClick={() => update({ items: items.filter((item) => item !== photo) })}>移除</AdminButton>
              </div>
              {active === photo.id && <>
                <AdminImagePicker label="內頁圖片" hint="" value={photo.imageUrl} pendingFile={photo.file}
                  onChange={(file: File) => change({ file })} onClear={() => change({ file: undefined, mediaId: "", imageUrl: "" })} />
                <AdminField label="圖片標題"><input value={photo.title} onChange={(e) => change({ title: e.target.value })} /></AdminField>
                <AdminField label="圖片說明"><textarea rows={2} value={photo.caption} onChange={(e) => change({ caption: e.target.value })} /></AdminField>
                <AdminToggle label="公開照片" checked={photo.isPublished} ariaLabel="公開照片" onChange={(isPublished: boolean) => change({ isPublished })} />
              </>}
            </div>
          );
        }} />
    </>
  );
}

const sections = ["基本資料", "活動內容", "相簿", "預覽"] as const;

export function ReportEditor({ report, update }: Props) {
  const [tab, setTab] = useState<typeof sections[number]>("基本資料");
  const content = report.eventContent;
  const change = (patch: Partial<Content>) => update({ eventContent: { ...content, ...patch } });
  const original = <AdminField label="詳細內容（段落之間空一行）">
    <textarea rows={8} value={report.detailText} onChange={(e) => update({ detailText: e.target.value })} />
  </AdminField>;
  return (
    <div className="event-editor">
      <div className="event-tools event-tabs">
        {sections.map((name) => (
          <AdminButton key={name} aria-pressed={name === tab} variant={tab === name ? "primary" : "ghost"} onClick={() => setTab(name)}>
            {name}
          </AdminButton>
        ))}
      </div>
      {tab === "基本資料" && <>
        <div className="event-tools">
          <AdminButton aria-pressed={!content.enabled} variant={!content.enabled ? "secondary" : "ghost"} onClick={() => change({ enabled: false })}>一般週報</AdminButton>
          <AdminButton aria-pressed={content.enabled} variant={content.enabled ? "secondary" : "ghost"} onClick={() => change({ enabled: true })}>活動特刊</AdminButton>
          <AdminHelp title="切換版型">特刊使用分區內容，原文留在活動內容分頁供比對。切回一般週報可重新顯示原文。</AdminHelp>
        </div>
        <div className="adminFormGrid">
          <AdminField label="週報標題" required className="span-2">
            <input maxLength={100} value={report.albumTitle} onChange={(e) => update({ albumTitle: e.target.value })} />
          </AdminField>
          {content.enabled && <>
            <AdminField label="活動主標">
              <input placeholder="預設使用週報標題" maxLength={100} value={content.headline} onChange={(e) => change({ headline: e.target.value })} />
            </AdminField>
            <AdminField label="主題風格">
              <select value={content.theme} onChange={(e) => change({ theme: e.target.value as Content["theme"] })}>
                {Object.entries(themes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </AdminField>
          </>}
          <AdminField label="摘要" className="span-2">
            <textarea rows={2} maxLength={500} value={report.albumDescription} onChange={(e) => update({ albumDescription: e.target.value })} />
          </AdminField>
          <AdminField label="期間文字" className={content.enabled ? "span-2" : ""}>
            <input maxLength={80} value={report.periodText} onChange={(e) => update({ periodText: e.target.value })} />
          </AdminField>
          {content.enabled && <AdminField label="開始時間（台灣）">
            <input type="datetime-local" value={content.startsAt?.slice(0, 16) ?? ""} onChange={(e) => change({ startsAt: e.target.value || null })} />
          </AdminField>}
          <AdminField label="結束時間（台灣）">
            <input type="datetime-local" value={report.endsAt.slice(0, 16)} onChange={(e) => update({ endsAt: e.target.value })} />
          </AdminField>
          {content.enabled && <>
            <AdminField label="活動地點"><input maxLength={160} value={content.location} onChange={(e) => change({ location: e.target.value })} /></AdminField>
            <AdminField label="名額或參與說明"><input maxLength={100} value={content.capacity} onChange={(e) => change({ capacity: e.target.value })} /></AdminField>
          </>}
          <AdminImagePicker label="週報封面" value={report.coverImageUrl} hint="" pendingFile={report.coverFile}
            onChange={(coverFile: File) => update({ coverFile })}
            onClear={() => update({ coverFile: undefined, coverImageUrl: "", coverMediaId: "" })} />
        </div>
        <div className="event-tools">
          <AdminToggle label="公開顯示" checked={report.isPublished} ariaLabel="公開顯示"
            onChange={(isPublished: boolean) => update({ isPublished })} />
          <AdminToggle label="首頁輪播" checked={report.onHome} ariaLabel="首頁輪播" disabled={!report.isPublished}
            onChange={(onHome: boolean) => update({ onHome })} />
          <AdminHelp title="首頁輪播">草稿不會在首頁出現。關閉輪播會停用這一期的所有推薦，排序及自訂文案可在首頁設定調整。</AdminHelp>
        </div>
      </>}
      {tab === "活動內容" && (content.enabled ? <>
        {!!report.detailText && <details>
          <summary>查看一般週報原文（特刊不顯示）</summary>
          <p className="event-original">{report.detailText}</p>
        </details>}
        <div className="event-tools">
          <strong>外部連結（選填）</strong>
          <AdminHelp title="外部連結">可以放報名表或其他資訊。週報只顯示連結，不查詢或管理報名狀態。移除網址即可隱藏按鈕。</AdminHelp>
        </div>
        <div className="adminFormGrid">
          <AdminField label="按鈕文字"><input maxLength={30} placeholder="查看連結" value={content.actionLabel} onChange={(e) => change({ actionLabel: e.target.value })} /></AdminField>
          <AdminField label="連結網址"><input type="url" maxLength={2048} placeholder="https://" value={content.actionUrl} onChange={(e) => change({ actionUrl: e.target.value })} /></AdminField>
        </div>
        <BlockEditor blocks={content.blocks} change={(blocks) => change({ blocks })} />
      </> : original)}
      {tab === "相簿" && <Photos report={report} update={update} />}
      {tab === "預覽" && <Preview report={report} />}
    </div>
  );
}
