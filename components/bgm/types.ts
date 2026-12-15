export type PlaybackMode = "sequential" | "shuffle" | "single";
export type StartupMode = "manual" | "auto";

export type BgmSettings = {
  isEnabled: boolean;
  playbackMode: PlaybackMode;
  startupMode: StartupMode;
  defaultVolume: number;
};

export type PublicBgm = {
  settings: BgmSettings;
  tracks: { id: string }[];
};

export type Preferences = { enabled?: boolean; volume?: number; muted?: boolean };
export type PlayerStatus = "paused" | "loading" | "playing" | "error";
export type PlayerState = {
  available: boolean;
  trackId: string | undefined;
  tracks: PublicBgm["tracks"];
  shuffle: boolean;
  suspended: boolean;
  status: PlayerStatus;
  volume: number;
  muted: boolean;
  volumeSupported: boolean;
};
