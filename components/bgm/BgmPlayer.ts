import { isBgmVolume, isPublicBgm } from "@/lib/bgm-validation";
import type { PlayerState, PlayerStatus, Preferences, PublicBgm } from "./types";

const PREFERENCES_KEY = "lucid-dream-bgm";
const SETTINGS_TTL_MS = 60_000;

export const initialPlayerState: PlayerState = {
  available: false,
  suspended: false,
  status: "paused",
  volume: 25,
  muted: false,
  volumeSupported: true,
};

function readPreferences(): Preferences {
  try {
    const input: unknown = JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) ?? "null");
    if (typeof input !== "object" || input === null) return {};
    return {
      enabled: "enabled" in input && typeof input.enabled === "boolean" ? input.enabled : undefined,
      volume: "volume" in input && isBgmVolume(input.volume) ? input.volume : undefined,
      muted: "muted" in input && typeof input.muted === "boolean" ? input.muted : undefined,
    };
  } catch {
    return {};
  }
}

function shuffled(ids: string[]) {
  const result = [...ids];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export class BgmPlayer {
  private readonly audio = new Audio();
  private readonly preferences = readPreferences();
  private readonly volumeSupported: boolean;
  private settings: PublicBgm | null = null;
  private request: AbortController | null = null;
  private refreshedAt = 0;
  private queue: string[] = [];
  private index = 0;
  private selected: string | undefined;
  private failed = new Set<string>();
  private status: PlayerStatus = "paused";
  private wantsPlayback = false;
  private suspended = false;
  private disposed = false;
  private playVersion = 0;

  constructor(private readonly update: (state: PlayerState) => void) {
    this.audio.preload = "none";
    this.audio.volume = 0.5;
    this.volumeSupported = this.audio.volume === 0.5;
    this.audio.addEventListener("playing", this.onPlaying);
    this.audio.addEventListener("waiting", this.onWaiting);
    this.audio.addEventListener("ended", this.onEnded);
    this.audio.addEventListener("error", this.onError);
  }

  refresh = async () => {
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    try {
      const response = await fetch("/api/public/bgm", { cache: "no-store", signal: request.signal });
      const result: unknown = response.ok ? await response.json() : null;
      if (request.signal.aborted || this.disposed) return;
      if (typeof result !== "object" || result === null
        || !("success" in result) || result.success !== true || !("data" in result) || !isPublicBgm(result.data)) {
        this.applySettings(null);
        return;
      }
      this.refreshedAt = Date.now();
      this.applySettings(result.data);
    } catch {
      if (!request.signal.aborted && !this.disposed) this.applySettings(null);
    } finally {
      if (this.request === request) this.request = null;
    }
  };

  toggle = () => {
    if (this.suspended || !this.queue.length) return;
    const enabled = this.status !== "playing" && this.status !== "loading";
    this.preferences.enabled = enabled;
    this.persist();
    this.wantsPlayback = enabled;
    if (!enabled) {
      this.pause();
      return;
    }
    if (this.failed.size) {
      this.failed.clear();
      this.clearSource();
      this.index = 0;
    }
    this.play();
  };

  setVolume = (volume: number) => {
    if (!isBgmVolume(volume)) return;
    this.preferences.volume = volume;
    this.persist();
    this.applyVolume();
    this.publish();
  };

  toggleMute = () => {
    this.preferences.muted = !this.preferences.muted;
    this.persist();
    this.applyVolume();
    this.publish();
  };

  suspend = () => {
    this.suspended = true;
    this.pause();
    return () => {
      if (this.disposed) return;
      this.suspended = false;
      if (this.wantsPlayback && this.queue.length) {
        if (this.audio.ended) this.advance();
        else this.play();
      }
      else this.publish();
    };
  };

  dispose() {
    this.disposed = true;
    this.request?.abort();
    this.audio.removeEventListener("playing", this.onPlaying);
    this.audio.removeEventListener("waiting", this.onWaiting);
    this.audio.removeEventListener("ended", this.onEnded);
    this.audio.removeEventListener("error", this.onError);
    this.clearSource();
  }

  private applySettings(next: PublicBgm | null) {
    const previous = this.settings;
    this.settings = next;
    const ids = next?.settings.isEnabled ? next.tracks.map(track => track.id) : [];
    if (ids.length === 0) {
      this.wantsPlayback = false;
      this.queue = [];
      this.failed.clear();
      this.clearSource();
      this.setStatus("paused");
      return;
    }

    const mode = next?.settings.playbackMode;
    const changed = !previous || previous.settings.playbackMode !== mode || !this.queue.length
      || previous.tracks.length !== ids.length || previous.tracks.some((track, index) => track.id !== ids[index]);
    if (changed) {
      const current = this.selected;
      this.failed.clear();
      this.queue = mode === "single" ? ids.slice(0, 1) : mode === "shuffle" ? shuffled(ids) : ids;
      if (mode === "shuffle" && current && this.queue.includes(current)) {
        this.queue = [current, ...this.queue.filter(id => id !== current)];
      }
      this.index = Math.max(0, current ? this.queue.indexOf(current) : 0);
      if (this.queue[this.index] !== current) this.clearSource();
    }
    this.applyVolume();
    if (!previous?.settings.isEnabled || previous.tracks.length === 0) {
      this.wantsPlayback = this.preferences.enabled ?? next?.settings.startupMode === "auto";
    }
    if (this.wantsPlayback && !this.suspended) {
      if (this.audio.ended) this.advance();
      else if (this.audio.paused) this.play();
      else this.publish();
      return;
    }
    this.publish();
  }

  private onEnded = () => {
    if (!this.wantsPlayback || this.suspended || !this.selected) return;
    if (Date.now() - this.refreshedAt >= SETTINGS_TTL_MS) {
      this.setStatus("loading");
      if (!this.request) void this.refresh();
      return;
    }
    this.advance();
  };

  private advance() {
    if (this.queue.every(id => this.failed.has(id))) {
      this.wantsPlayback = false;
      this.setStatus("error");
      return;
    }
    do {
      this.index += 1;
      if (this.index >= this.queue.length) {
        if (this.settings?.settings.playbackMode === "shuffle") this.queue = shuffled(this.queue);
        this.index = 0;
      }
    } while (this.failed.has(this.queue[this.index]));
    this.play();
  }

  private onPlaying = () => {
    if (this.wantsPlayback && !this.suspended) this.setStatus("playing");
  };

  private onWaiting = () => {
    if (this.wantsPlayback && !this.suspended) this.setStatus("loading");
  };

  private onError = () => {
    if (!this.audio.error || !this.selected || !this.wantsPlayback || this.suspended) return;
    this.failed.add(this.selected);
    this.advance();
  };

  private play() {
    const track = this.queue[this.index];
    if (!track) return;
    const version = ++this.playVersion;
    if (track !== this.selected) {
      this.selected = track;
      this.audio.src = `/api/public/bgm/tracks/${encodeURIComponent(track)}/content`;
    } else if (this.audio.ended) {
      this.audio.currentTime = 0;
    }
    this.setStatus("loading");
    void this.audio.play().catch((error: unknown) => {
      if (this.disposed || version !== this.playVersion) return;
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        this.wantsPlayback = false;
        this.setStatus("paused");
      } else {
        this.failed.add(track);
        this.advance();
      }
    });
  }

  private pause() {
    this.playVersion += 1;
    this.audio.pause();
    this.setStatus("paused");
  }

  private clearSource() {
    this.playVersion += 1;
    this.selected = undefined;
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
  }

  private persist() {
    try { window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(this.preferences)); }
    catch { /* Playback remains available for the current page. */ }
  }

  private get volume() {
    return this.preferences.volume ?? this.settings?.settings.defaultVolume ?? initialPlayerState.volume;
  }

  private applyVolume() {
    this.audio.volume = this.volume / 100;
    this.audio.muted = this.preferences.muted ?? false;
  }

  private setStatus(status: PlayerStatus) {
    this.status = status;
    this.publish();
  }

  private publish() {
    if (this.disposed) return;
    this.update({
      available: this.queue.length > 0,
      suspended: this.suspended,
      status: this.status,
      volume: this.volume,
      muted: this.preferences.muted ?? false,
      volumeSupported: this.volumeSupported,
    });
  }
}
