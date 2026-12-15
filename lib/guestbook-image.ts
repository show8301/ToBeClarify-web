import { prepareImage } from "./image-preparation";

export type CompressedGuestbookImage = {
  base64: string;
  previewUrl: string;
  size: number;
};

export async function compressGuestbookImage(file: File): Promise<CompressedGuestbookImage> {
  if (file.size > 15 * 1024 * 1024) throw new Error("原始圖片不可超過 15 MiB，請先縮小後再上傳。");
  // In-budget images can go directly to the guestbook's mandatory server-side sanitization.
  const { file: compressed } = await prepareImage(file, {
    width: 1600, height: 1600, maxBytes: 2 * 1024 * 1024,
    maxInputEdge: 6000, maxInputPixels: 12_000_000,
  });

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("無法讀取處理後的圖片。"));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("圖片讀取失敗，請重新選擇。"));
    reader.readAsDataURL(compressed);
  });

  return { base64, previewUrl: `data:${compressed.type};base64,${base64}`, size: compressed.size };
}
