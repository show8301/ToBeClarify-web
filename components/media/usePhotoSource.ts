import { useEffect, useMemo, useState } from "react";
import { photoSources, selectPhoto } from "./photoSources";
import type { PhotoSource } from "./photoSources";

type Displayed = { original: string; url: string; width: number };

export function usePhotoSource(src: string, candidates: PhotoSource[] | undefined,
  viewport: { width: number; height: number }, scale: number) {
  const [density, setDensity] = useState(1);
  const [display, setDisplay] = useState<Displayed | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const sources = useMemo(() => photoSources(src, candidates), [src, candidates]);
  const choice = selectPhoto(sources, viewport.width, viewport.height, density, scale);
  const active = display?.original === src ? display : null;
  const target = choice?.source.url;
  const width = choice?.source.width ?? 0;
  const currentWidth = active?.width ?? 0;

  useEffect(() => {
    const update = () => setDensity(window.devicePixelRatio || 1);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (!target || currentWidth >= width || failed === target) return;
    let cancelled = false;
    const image = new Image();
    const load = async () => {
      try {
        image.src = target;
        await image.decode();
        if (!cancelled) setDisplay({ original: src, url: target, width });
      } catch {
        if (!cancelled) setFailed(target);
      }
    };
    // Debounce intermediate levels during pinch without delaying the first frame.
    const timer = window.setTimeout(load, currentWidth ? 90 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (!image.complete) image.removeAttribute("src");
    };
  }, [src, target, width, currentWidth, failed]);

  return {
    url: active?.url ?? (sources.length && !failed ? undefined : src),
    nativeUrl: sources.at(-1)?.url,
    nativeScale: choice?.nativeScale,
    density,
    degraded: !!target && failed === target,
    onError: () => {
      if (active) {
        setDisplay(null);
        setFailed(active.url);
      }
    },
  };
}
