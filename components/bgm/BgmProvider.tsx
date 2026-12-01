"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { BgmPlayer, initialPlayerState } from "./BgmPlayer";
import type { PlayerState } from "./types";

type BgmContextValue = PlayerState & {
  toggle: () => void;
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
  const player = useRef<BgmPlayer | null>(null);
  const [state, setState] = useState(initialPlayerState);
  const actions = useMemo(() => ({
    toggle: () => player.current?.toggle(),
    toggleMute: () => player.current?.toggleMute(),
    setVolume: (volume: number) => player.current?.setVolume(volume),
    refresh: async () => { await player.current?.refresh(); },
    suspend: () => player.current?.suspend() ?? (() => {}),
  }), []);

  useEffect(() => {
    if (window.self !== window.top) return;
    const instance = new BgmPlayer(setState);
    player.current = instance;
    void instance.refresh();
    return () => {
      instance.dispose();
      player.current = null;
    };
  }, []);

  return <BgmContext.Provider value={{ ...state, ...actions }}>{children}</BgmContext.Provider>;
}
