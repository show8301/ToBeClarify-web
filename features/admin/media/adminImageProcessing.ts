import { prepareImage } from "../../../lib/image-preparation.ts";
import type { ImageArea, PreparedImage } from "../../../lib/image-preparation.ts";

type ImageOptions = { width?: number; height?: number; artwork?: boolean };
type UploadDetails = PreparedImage & { source: File; artwork: boolean };

// Keep the uncropped selection only for the lifetime of the pending file.
const details = new WeakMap<File, UploadDetails>();

export function imageSource(file: File) {
  return details.get(file)?.source ?? file;
}

export function imageStatus(file: File) {
  const info = details.get(file);
  const size = file.size < 1024 * 1024 ? `${Math.ceil(file.size / 1024)} KiB` : `${(file.size / 1024 / 1024).toFixed(2)} MiB`;
  if (!info) return `待上傳 ${size}`;
  const { inputWidth, inputHeight, width, height, artwork } = info;
  return `來源 ${inputWidth} × ${inputHeight}，${artwork ? "無損圖稿" : "照片"}最高 ${width} × ${height} px，待上傳 ${size}。`;
}

export function isArtwork(file: File) {
  return details.get(file)?.artwork ?? false;
}

export async function prepareAdminImage(source: File, options: ImageOptions = {}, crop?: ImageArea) {
  // Send lossless crops for server-side encoding. Never transmit the area outside the crop.
  const result = await prepareImage(source, {
    width: options.width ?? 4096,
    height: options.height ?? 4096,
    maxBytes: 9 * 1024 * 1024,
    maxInputPixels: 32_000_000,
    maxInputEdge: 16384,
    minimumEdge: 2048,
    lossless: Boolean(crop || options.artwork),
    crop,
  });
  details.set(result.file, { ...result, source, artwork: !!options.artwork });
  return result.file;
}
