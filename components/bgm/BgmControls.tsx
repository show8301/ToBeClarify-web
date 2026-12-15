"use client";

import { LoaderCircle, Pause, Play, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useBgm } from "./BgmProvider";

type BgmControlsProps = { trackTitle?: string };

export function BgmControls({ trackTitle }: BgmControlsProps) {
  const { available, suspended, status, volume, muted, volumeSupported, toggle, toggleMute, setVolume,
    tracks, trackId, skip, shuffle, toggleShuffle } = useBgm();
  if (!available) return null;
  const personal = trackTitle !== undefined;
  const buttonClass = personal ? "iconActionButton" : undefined;
  const disableNavigation = suspended || tracks.length < 2;
  const active = status === "playing" || status === "loading";
  const playLabel = active ? "暫停背景音樂" : "播放背景音樂";
  const playButton = (
    <button type="button" className={buttonClass} onClick={toggle} disabled={suspended} aria-label={playLabel} title={playLabel}>
      {status === "loading" ? <LoaderCircle className="bgmLoading" aria-hidden="true" />
        : active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
    </button>
  );
  const volumeControls = (
    <>
      <button type="button" className={buttonClass} onClick={toggleMute} aria-label="背景音樂靜音"
        aria-pressed={muted} title={muted ? "解除靜音" : "靜音"}>
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
      {volumeSupported && <input type="range" min={0} max={100} value={volume}
        aria-label="背景音樂音量" aria-valuetext={`${volume}%`}
        onChange={event => setVolume(event.currentTarget.valueAsNumber)} />}
    </>
  );
  return (
    <div className="bgmControls" role="group" aria-label="背景音樂">
      {personal ? <>
        <div className="bgmTrackTitle" title={trackTitle} aria-live="polite" aria-atomic="true">
          <span key={trackId} style={{ animationDuration: `${Math.max(6, trackTitle.length * 0.4)}s` }}>{trackTitle}</span>
        </div>
        <div className="bgmTransport">
          <button type="button" className="iconActionButton" onClick={() => skip(-1)}
            disabled={disableNavigation} aria-label="上一首" title="上一首">
            <SkipBack aria-hidden="true" />
          </button>
          {playButton}
          <button type="button" className="iconActionButton" onClick={() => skip(1)}
            disabled={disableNavigation} aria-label="下一首" title="下一首">
            <SkipForward aria-hidden="true" />
          </button>
          <button type="button" className="iconActionButton bgmShuffle" onClick={toggleShuffle}
            disabled={disableNavigation} aria-label="隨機播放" aria-pressed={shuffle}
            title={shuffle ? "關閉隨機播放（僅自己）" : "開啟隨機播放（僅自己）"}>
            <Shuffle aria-hidden="true" />
          </button>
        </div>
        <div className="bgmVolume">{volumeControls}</div>
      </> : <>{playButton}{volumeControls}</>}
      <span className="sr-only" role="status">
        {suspended ? "背景音樂因試聽暫停" : status === "error" ? "目前曲目無法播放" : status === "loading" ? "正在載入背景音樂" : ""}
      </span>
    </div>
  );
}
