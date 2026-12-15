export type PhotoSource = { url: string; width: number; height: number };
type GalleryPicture = { imageUrl: string; thumbnailUrl?: string | null; sources?: PhotoSource[] };

// Accept only variants of the media asset already supplied by the public API.
export function photoSources(src: string, candidates: unknown): PhotoSource[] {
  if (!Array.isArray(candidates)) return [];
  const valid: PhotoSource[] = [];
  const entries: unknown[] = candidates;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || !("url" in entry) || !("width" in entry) || !("height" in entry)) continue;
    const { url, width, height } = entry;
    if (typeof url !== "string" || typeof width !== "number" || typeof height !== "number"
      || !Number.isInteger(width) || !Number.isInteger(height)
      || width < 1 || height < 1 || Math.max(width, height) > 4096) continue;
    try {
      const base = new URL(src, "https://local.invalid");
      const variant = new URL(url, "https://local.invalid");
      if (!["http:", "https:"].includes(variant.protocol) || variant.origin !== base.origin
        || variant.pathname !== base.pathname || variant.username || variant.password
        || !/^(tile|screen|photo|zoom)-v2$/.test(variant.searchParams.get("variant") ?? "")) continue;
      valid.push({ url, width, height });
    } catch { continue; }
  }
  return valid.sort((a, b) => a.width - b.width || a.height - b.height);
}

export function thumbnailSet(photo: GalleryPicture) {
  const tile = photoSources(photo.imageUrl, photo.sources).find(item => item.url.includes("variant=tile-v2"));
  return tile && photo.thumbnailUrl ? `${photo.thumbnailUrl} 1x, ${tile.url} 2x` : undefined;
}

export function selectPhoto(sources: PhotoSource[], width: number, height: number, density: number, scale: number) {
  const largest = sources.at(-1);
  if (!largest || !width || !height) return null;
  const fit = Math.min(width / largest.width, height / largest.height) * density;
  const pixels = Math.max(largest.width, largest.height) * fit * scale;
  // Tile images are for grids, not the first view of a detailed photograph.
  const source = sources.find(item => !item.url.includes("variant=tile-v2")
    && Math.max(item.width, item.height) >= pixels - 0.5) ?? largest;
  return { source, nativeScale: 1 / fit };
}
