"use client";

import { LoaderCircle, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useBgm } from "./BgmProvider";

export function BgmControls() {
  const { available, suspended, status, volume, muted, volumeSupported, toggle, toggleMute, setVolume } = useBgm();
  if (!available) return null;
  const active = status === "playing" || status === "loading";
  const playLabel = active ? "暫停背景音樂" : "播放背景音樂";
  return (
    <div className="bgmControls" role="group" aria-label="背景音樂">
      <button type="button" onClick={toggle} disabled={suspended} aria-label={playLabel} title={playLabel}>
        {status === "loading" ? <LoaderCircle className="bgmLoading" aria-hidden="true" />
          : active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <button type="button" onClick={toggleMute} aria-label="背景音樂靜音" aria-pressed={muted} title={muted ? "解除靜音" : "靜音"}>
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
      {volumeSupported && <input type="range" min={0} max={100} value={volume}
        aria-label="背景音樂音量" aria-valuetext={`${volume}%`}
        onChange={event => setVolume(event.currentTarget.valueAsNumber)} />}
      <span className="sr-only" role="status">
        {suspended ? "背景音樂因試聽暫停" : status === "error" ? "目前曲目無法播放" : status === "loading" ? "正在載入背景音樂" : ""}
      </span>
    </div>
  );
}
