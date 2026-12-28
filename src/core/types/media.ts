import type { Track } from "./music";

export type MediaKind = "artist" | "album" | "playlist";

/** An artist, album or playlist, to open as a page. */
export interface MediaItem {
  kind: MediaKind;
  id: string;
  title: string;
  /** What it is in a word: Artist, Album, EP, Single, Playlist. */
  label: string;
  subtitle: string;
  artworkUrl?: string | null;
}

export interface MediaShelf {
  title: string;
  items: MediaItem[];
}

export interface MediaPage extends MediaItem {
  description?: string | null;
  bannerUrl?: string | null;
  artist?: MediaItem | null;
  tracks: Track[];
  shelves: MediaShelf[];
}

export type SearchKind = "all" | "songs" | "videos" | "albums" | "artists" | "playlists";

export interface SearchResults {
  /** The query as it was understood, when that is not how it was typed. */
  corrected?: string | null;
  top?: MediaItem | null;
  songs: Track[];
  videos: Track[];
  albums: MediaItem[];
  artists: MediaItem[];
  playlists: MediaItem[];
}
