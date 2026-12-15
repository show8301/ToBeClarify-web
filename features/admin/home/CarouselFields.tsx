import { AdminField, AdminImagePicker, AdminToggle } from "../shared/AdminShared.jsx";

type Album = {
  id: string; albumTitle: string; albumDescription: string | null; coverImageUrl: string | null;
  periodText: string | null; isPublished: boolean;
};
type Carousel = {
  albumId: string; customFields: number; overrideTitle: string; overrideSummary: string; eventTimeSnapshot: string | null;
  overrideImageUrl: string | null; overrideMediaId: string | null; ctaLabel: string; _file: File | null; isEnabled: boolean;
};
type Props = { reports: Album[]; value: Carousel; update: (next: Carousel) => void };
const fields = [
  { bit: 1, key: "overrideTitle", name: "標題", limit: 120 },
  { bit: 2, key: "overrideSummary", name: "摘要", limit: 255 },
  { bit: 4, key: "eventTimeSnapshot", name: "期間文字", limit: 80 },
] as const;
const IMAGE = 8;

export function carouselCopy(value: Carousel, reports: Album[]) {
  const album = reports.find((report) => report.id === value.albumId);
  const mask = value.customFields ?? 15;
  return {
    published: album?.isPublished,
    overrideTitle: (mask & 1 && value.overrideTitle) || album?.albumTitle || "",
    overrideSummary: mask & 2 ? value.overrideSummary : album?.albumDescription ?? "",
    eventTimeSnapshot: mask & 4 ? value.eventTimeSnapshot : album?.periodText ?? "",
    image: (mask & IMAGE && value.overrideImageUrl) || album?.coverImageUrl,
  };
}

export function CarouselFields({ reports, value, update }: Props) {
  const copy = carouselCopy(value, reports);
  const mask = value.customFields ?? 15;
  const change = (patch: Partial<Carousel>) => update({ ...value, ...patch });
  const toggle = (bit: number) => change({ customFields: mask ^ bit });
  return (
    <div className="event-editor">
      <AdminField label="對應週報">
        <select value={value.albumId} onChange={(e) => change({ albumId: e.target.value, customFields: 0,
          overrideTitle: "", overrideSummary: "", eventTimeSnapshot: "", overrideMediaId: null, overrideImageUrl: null, _file: null })}>
          {reports.filter((row) => row.isPublished || row.id === value.albumId).map((row) => (
            <option key={row.id} value={row.id}>{row.albumTitle}{!row.isPublished && "（未公開）"}</option>
          ))}
        </select>
      </AdminField>
      {!copy.published && <p role="status">週報未公開，首頁暫時隱藏這張輪播。</p>}
      <p>預設沿用週報。開啟自訂後，該欄位會保留首頁專用內容。</p>
      {fields.map(({ bit, key, name, limit }) => (
        <div key={key} className="event-block">
          <AdminToggle ariaLabel={`自訂${name}`} label={`自訂${name}`} checked={!!(mask & bit)} onChange={() => toggle(bit)} />
          {mask & bit ? (
            <AdminField label={name}>
              <input maxLength={limit} value={value[key] ?? ""} onChange={(e) => change({ [key]: e.target.value })} />
            </AdminField>
          ) : <small>{copy[key] || "週報未填寫"}</small>}
        </div>
      ))}
      <AdminToggle ariaLabel="自訂圖片" label="自訂圖片" checked={!!(mask & IMAGE)} onChange={() => toggle(IMAGE)} />
      {!!(mask & IMAGE) && (
        <AdminImagePicker label="首頁圖片" hint="" value={value.overrideImageUrl} pendingFile={value._file}
          onChange={(file: File) => change({ _file: file })} onClear={() => change({ _file: null, overrideMediaId: null, overrideImageUrl: null })} />
      )}
      <AdminField label="按鈕文字">
        <input maxLength={40} value={value.ctaLabel ?? ""} onChange={(e) => change({ ctaLabel: e.target.value })} />
      </AdminField>
      <AdminToggle ariaLabel="啟用輪播" label="啟用輪播" checked={value.isEnabled} onChange={(isEnabled: boolean) => change({ isEnabled })} />
    </div>
  );
}
