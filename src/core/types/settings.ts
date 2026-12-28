export type SettingsSectionId =
  | "audio-lab"
  | "playback"
  | "now-playing"
  | "app-behaviour"
  | "customisation"
  | "integrations"
  | "modules"
  | "storage"
  | "device-integration"
  | "profiles"
  | "about";

export type AudioQuality = "Auto" | "Lossless" | "High" | "Normal";

export type TransitionMode = "Gapless" | "Crossfade 4s" | "Crossfade 8s" | "Off";

export type CoverQuality = "Best" | "High" | "Standard";

export type SleepTimerMinutes = 0 | 15 | 30 | 60;

export type AccentThemeId = "mono" | "amber" | "cobalt" | "violet" | "emerald";

export interface EqualizerPreset {
  id: string;
  name: string;
  gains: number[];
}

export interface AppSettings {
  profileName: string;
  avatarAccent: string;
  audioQuality: AudioQuality;
  transitionMode: TransitionMode;
  eqPresetId: string;
  eqBands: number[];
  autoplay: boolean;
  normalizeVolume: boolean;
  hardwareMediaKeys: boolean;
  outputDevice: string;
  lyricsBloom: boolean;
  ambientBackdrop: boolean;
  coverQuality: CoverQuality;
  youtubeVideoMode: boolean;
  showTimestamps: boolean;
  startCollapsedSidebar: boolean;
  minimizeToTray: boolean;
  launchAtLogin: boolean;
  smoothScrolling: boolean;
  compactCards: boolean;
  accentTheme: AccentThemeId;
  discordRpc: boolean;
  lastFmScrobble: boolean;
  mcpServer: boolean;
  moduleYoutube: boolean;
  moduleLyrics: boolean;
  moduleLocalScanner: boolean;
  moduleSponsorBlock: boolean;
  mprisEnabled: boolean;
}
