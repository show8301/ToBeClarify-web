"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { BgmPlayer, initialPlayerState } from "./BgmPlayer";
import type { PlayerState } from "./types";

type BgmContextValue = PlayerState & {
  toggle: () => void;
  skip: (direction: -1 | 1) => void;
  toggleShuffle: () => void;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  refresh: () => Promise<void>;
  suspend: () => () => void;
};

const BgmContext = createContext<BgmContextValue | null>(null);

export function useBgm() {
  const value = useContext(BgmContext);
  if (!value) throw new Error("BgmProvider is required.");
  return value;
}

export function BgmProvider({ children }: { children: ReactNode }) {
  // A nested player lives only for the signed-in session. Pause the site
  // player without changing its track, volume or stored playback preference.
  const suspendParent = useContext(BgmContext)?.suspend;
  const player = useRef<BgmPlayer | null>(null);
  const [state, setState] = useState(initialPlayerState);
  const actions = useMemo(() => ({
    toggle: () => player.current?.toggle(),
    skip: (direction: -1 | 1) => player.current?.skip(direction),
    toggleShuffle: () => player.current?.toggleShuffle(),
    toggleMute: () => player.current?.toggleMute(),
    setVolume: (volume: number) => player.current?.setVolume(volume),
    refresh: async () => { await player.current?.refresh(); },
    suspend: () => player.current?.suspend() ?? (() => {}),
  }), []);

  useEffect(() => {
    if (window.self !== window.top) return;
    const resumeParent = suspendParent?.();
    const instance = new BgmPlayer(setState, Boolean(suspendParent));
    player.current = instance;
    void instance.refresh();
    return () => {
      instance.dispose();
      player.current = null;
      resumeParent?.();
    };
  }, [suspendParent]);

  return <BgmContext.Provider value={{ ...state, ...actions }}>{children}</BgmContext.Provider>;
}
