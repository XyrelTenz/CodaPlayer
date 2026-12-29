export type ViewId = "home" | "library" | "folders" | "search" | "profile";

export type LibraryTab = "all" | "playlists" | "liked" | "history" | "devices";

export type NowPlayingPanel = "lyrics" | "queue";

export type RepeatMode = "off" | "all" | "one";

export type TrackSource = "catalog" | "youtube" | "audius" | "itunes" | "local";

export type LyricsSync = "word" | "line" | "plain";

export type LyricsSource = string;

export type ArtVariant =
  | "highway"
  | "crowd"
  | "bandWarm"
  | "butterfly"
  | "skyField"
  | "sketchDiary"
  | "acoustic"
  | "comicDoc"
  | "neonCity"
  | "nightRoad"
  | "retroStage"
  | "cyanEclipse"
  | "fireflies"
  | "crimsonTape"
  | "emeraldGlow"
  | "sunsetSil"
  | "amberMist"
  | "indigoWave"
  | "violetRain"
  | "graphite"
  | "silverVinyl"
  | "blueHorizon";

export interface LyricWord {
  text: string;
  start: number;
  end: number;
  spaceAfter: boolean;
}

export interface LyricLine {
  time: number;
  end?: number;
  text: string;
  words?: LyricWord[];
  isBacking?: boolean;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  year?: number;
  genre: string;
  moods: string[];
  plays: number;
  artVariant: ArtVariant;
  accentColors: [string, string, string];
  coverWordmark?: string;
  coverSubline?: string;
  lyrics?: LyricLine[];
  lyricsLoaded?: boolean;
  lyricsSync?: LyricsSync;
  lyricsSource?: LyricsSource;
  audioUrl?: string;
  userAgent?: string;
  artworkUrl?: string;
  source?: TrackSource;
  sourceId?: string;
  streamResolved?: boolean;
  isLocal?: boolean;
  fileSizeBytes?: number;
  sourceLabel?: string;
  explicit?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
}

export interface MoodCard {
  id: string;
  label: string;
  gradientFrom: string;
  gradientTo: string;
  accentBox: string;
  matchTag: string;
}
