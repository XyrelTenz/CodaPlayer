export type ViewId = "home" | "library" | "folders" | "search";

export type LibraryTab = "all" | "playlists" | "liked" | "history" | "devices";

export type NowPlayingPanel = "lyrics" | "queue";

export type RepeatMode = "off" | "all" | "one";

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

export interface LyricLine {
  time: number;
  text: string;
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
  audioUrl?: string;
  artworkUrl?: string;
  isLocal?: boolean;
  fileSizeBytes?: number;
  sourceLabel?: string;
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
