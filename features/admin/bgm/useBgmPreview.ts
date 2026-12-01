import { useCallback, useEffect, useRef, useState } from "react";
import { useBgm } from "@/components/bgm/BgmProvider";
import { bgmAdminApi } from "./api";

export function useBgmPreview(onError: (message: string) => void) {
  const { suspend } = useBgm();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const active = useRef<{ id: string; dispose: () => void; release: () => void } | null>(null);

  const cleanup = useCallback(() => {
    const preview = active.current;
    if (!preview) return;
    active.current = null;
    preview.dispose();
    preview.release();
  }, []);
  useEffect(() => cleanup, [cleanup]);

  const stop = () => {
    cleanup();
    setPreviewId(null);
    setIsLoading(false);
  };

  function toggle(id: string) {
    if (active.current?.id === id) {
      stop();
      return;
    }
    // Keep the original suspension when switching directly between previews.
    const release = active.current?.release ?? suspend();
    active.current?.dispose();

    const audio = new Audio(bgmAdminApi.content(id));
    const preview = {
      id,
      release,
      dispose() {
        audio.removeEventListener("ended", ended);
        audio.removeEventListener("error", fail);
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      },
    };
    active.current = preview;
    setPreviewId(id);
    setIsLoading(true);
    const fail = () => {
      if (active.current !== preview) return;
      stop();
      onError("無法試聽這首音樂。");
    };
    const ended = () => {
      if (active.current === preview) stop();
    };
    audio.addEventListener("ended", ended, { once: true });
    audio.addEventListener("error", fail, { once: true });
    void audio.play().then(() => {
      if (active.current === preview) setIsLoading(false);
    }, fail);
  }

  return { previewId, isLoading, toggle, stop };
}

export function readDuration(file: File, signal: AbortSignal) {
  return new Promise<number | null>(resolve => {
    if (signal.aborted) {
      resolve(null);
      return;
    }
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const finish = () => {
      const { duration } = audio;
      clearTimeout(timer);
      audio.removeEventListener("loadedmetadata", finish);
      audio.removeEventListener("error", finish);
      signal.removeEventListener("abort", finish);
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : null);
    };
    const timer = setTimeout(finish, 2500);
    signal.addEventListener("abort", finish, { once: true });
    audio.addEventListener("loadedmetadata", finish, { once: true });
    audio.addEventListener("error", finish, { once: true });
    audio.preload = "metadata";
    audio.src = url;
  });
}
