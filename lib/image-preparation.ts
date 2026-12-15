const SUPPORTED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MiB = 1024 * 1024;

export type ImageArea = { x: number; y: number; width: number; height: number };
type Preparation = {
  width: number;
  height: number;
  maxBytes: number;
  maxInputPixels: number;
  maxInputEdge: number;
  crop?: ImageArea;
  lossless?: boolean;
  minimumEdge?: number;
};
export type PreparedImage = {
  file: File;
  inputWidth: number;
  inputHeight: number;
  width: number;
  height: number;
};

export async function assertStaticImage(file: File) {
  if (!file || !SUPPORTED.has(file.type) || !file.size) throw new Error("請選擇有效的 JPEG、PNG 或 WebP 圖片。");
  const header = new DataView(await file.slice(0, 30).arrayBuffer());
  if (header.byteLength < 24) throw new Error("圖片檔案不完整。");
  const animated = new Error("僅支援靜態圖片，請選擇單張圖片。");
  if (header.getUint32(0) === 0x52494646 && header.getUint32(12) === 0x56503858 && (header.getUint8(20) & 2)) {
    throw animated;
  }
  // APNG places acTL before the first IDAT. Check before canvas can discard later frames.
  if (header.getUint32(0) !== 0x89504e47) return;
  let offset = 8;
  for (let count = 0; count < 256 && offset + 8 <= file.size; count++) {
    const chunk = new DataView(await file.slice(offset, offset + 8).arrayBuffer());
    const type = chunk.getUint32(4);
    if (type === 0x6163544c) throw animated;
    if (type === 0x49444154) return;
    offset += chunk.getUint32(0) + 12;
  }
  throw new Error("無法確認 PNG 格式，請另存為靜態圖片。");
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === type) resolve(blob);
      else reject(new Error("此瀏覽器無法輸出指定格式的圖片。"));
    }, type, quality);
  });
}

export function imageFileName(name: string, type: string) {
  const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return `${name.replace(/\.[^.]+$/, "") || "image"}.${extension}`;
}

export async function prepareImage(file: File, policy: Preparation): Promise<PreparedImage> {
  await assertStaticImage(file);
  const image = new Image();
  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    image.src = url;
    try { await image.decode(); } catch { throw new Error("無法讀取圖片，請確認檔案內容。"); }
    const inputWidth = image.naturalWidth;
    const inputHeight = image.naturalHeight;
    const crop = policy.crop ?? { x: 0, y: 0, width: inputWidth, height: inputHeight };
    if (crop.width < 1 || crop.height < 1 || crop.x < 0 || crop.y < 0
      || crop.x + crop.width > inputWidth + 1 || crop.y + crop.height > inputHeight + 1) {
      throw new Error("裁切範圍超出原圖，請重新調整。");
    }
    let scale = Math.min(1, policy.width / crop.width, policy.height / crop.height);
    const result = (output: File): PreparedImage => ({
      file: output, inputWidth, inputHeight,
      width: Math.max(1, Math.round(crop.width * scale)),
      height: Math.max(1, Math.round(crop.height * scale)),
    });
    // The API owns normalization. Pass acceptable inputs through without an extra lossy encode.
    if (!policy.crop && file.size <= policy.maxBytes && inputWidth * inputHeight <= policy.maxInputPixels
      && Math.max(inputWidth, inputHeight) <= policy.maxInputEdge) return result(file);

    const context = canvas.getContext("2d");
    if (!context) throw new Error("瀏覽器無法處理此圖片。");
    const type = policy.lossless ? "image/png" : "image/webp";
    for (let attempt = 0; attempt < 12; attempt++) {
      const { width, height } = result(file);
      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
      for (const quality of policy.lossless ? [undefined] : [0.95, 0.91, 0.87]) {
        const blob = await encode(canvas, type, quality);
        if (blob.size <= policy.maxBytes) return result(new File([blob], imageFileName(file.name, type), { type }));
      }
      if (policy.lossless || Math.max(width, height) * .85 < (policy.minimumEdge ?? 1)) break;
      scale *= .85;
    }
    throw new Error(`保留畫質後仍超過 ${policy.maxBytes / MiB} MiB，請先裁切或縮小圖片。`);
  } finally {
    URL.revokeObjectURL(url);
    image.removeAttribute("src");
    canvas.width = canvas.height = 0;
  }
}
