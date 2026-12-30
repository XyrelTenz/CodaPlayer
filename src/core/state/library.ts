import { Storage, batch, computed, signal } from "nsh";
import { INITIAL_TRACKS } from "../data/catalog";
import { backendResting } from "../services/audioBackend";
import { pickSongs } from "../services/localFiles";
import { fetchAudiusTrending, searchCatalog } from "../services/musicApi";
import type { SearchKind, SearchResults } from "../types/media";
import type { ArtVariant, Playlist, Track } from "../types/music";
import { formatHoursMinutes } from "../utils/format";
import { withoutPresets, type SavedLibrary } from "./savedLibrary";
import { showToast } from "./ui";

const MAX_RECENTS = 50;
const STORAGE_LIBRARY_KEY = "codaplayer.library.v1";

export const tracks = signal<Track[]>(INITIAL_TRACKS);
/** What was queued from a page; a song joins `tracks` once it plays. */
export const queuedTracks = signal<Track[]>([]);
export const recentPlayedIds = signal<string[]>([]);
export const likedIds = signal<string[]>([]);
export const playlists = signal<Playlist[]>([]);
export const downloadedIds = signal<string[]>([]);

export const searchQuery = signal("");
export const searchHistory = signal<string[]>([]);
export const activeSearchFilter = signal<string | null>(null);
export const searchLoading = signal(false);
export const searchError = signal<string | null>(null);
export const searchKind = signal<SearchKind>("all");
export const searchResults = signal<SearchResults | null>(null);
export const trendingTracks = signal<Track[]>([]);
export const trendingLoading = signal(false);

export const totalPlays = signal(0);
export const totalListenedSeconds = signal(0);

let searchRunId = 0;
let searchDebounceTimer: number | undefined;
let trendingLoaded = false;

export function clearSearchTimer() {
  if (searchDebounceTimer !== undefined) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = undefined;
  }
}

export function upsertTrack(track: Track) {
  tracks.update((list) => {
    const idx = list.findIndex((t) => t.id === track.id);
    // `plays` counts the user's own; what a source says is how often everyone played it
    if (idx === -1) return [{ ...track, plays: 0 }, ...list];
    const existing = list[idx];
    const merged: Track = {
      ...existing,
      ...track,
      plays: existing.plays,
      lyrics: track.lyrics?.length ? track.lyrics : existing.lyrics,
      lyricsLoaded: track.lyricsLoaded || existing.lyricsLoaded,
      lyricsSync: track.lyricsSync ?? existing.lyricsSync,
      lyricsSource: track.lyricsSource ?? existing.lyricsSource,
      artworkUrl: track.artworkUrl ?? existing.artworkUrl,
      audioUrl: track.audioUrl ?? existing.audioUrl,
      userAgent: track.userAgent ?? existing.userAgent,
    };
    const next = [...list];
    next[idx] = merged;
    return next;
  });
}

export function patchTrack(trackId: string, patch: Partial<Track>) {
  for (const list of [tracks, queuedTracks, trendingTracks]) {
    list.update((all) => all.map((t) => (t.id === trackId ? { ...t, ...patch } : t)));
  }
}

export async function loadTrendingFeed(force = false) {
  if (trendingLoaded && !force) return;
  trendingLoaded = true;
  trendingLoading.set(true);
  try {
    const items = await fetchAudiusTrending(14);
    if (items.length > 0) {
      trendingTracks.set(items);
    }
  } catch {} finally {
    trendingLoading.set(false);
  }
}

function clearResults() {
  ++searchRunId;
  searchKind.set("all");
  searchResults.set(null);
  searchLoading.set(false);
  searchError.set(null);
}

export async function performOnlineSearch(rawQuery: string) {
  clearSearchTimer();
  const q = rawQuery.trim();
  if (q.length < 2 || q.includes("youtube.com/") || q.includes("youtu.be/")) {
    clearResults();
    return;
  }
  const myRun = ++searchRunId;
  searchLoading.set(true);
  searchError.set(null);
  try {
    const found = await searchCatalog(q, searchKind());
    // Songs can also come from elsewhere; the rest only from there
    const isMissing =
      [found.videos, found.albums, found.artists, found.playlists].every((l) => l.length === 0) &&
      (searchKind() !== "songs" || found.songs.length === 0);
    const resting = isMissing && (await backendResting());
    if (myRun !== searchRunId) return;
    searchResults.set(found);
    if (resting) {
      searchError.set("YouTube Music isn't answering right now. Try again in a few minutes.");
    }
  } catch {
    if (myRun === searchRunId) searchError.set("Unable to reach music catalog right now");
  } finally {
    if (myRun === searchRunId) searchLoading.set(false);
  }
}

/** Waits for a pause in typing, so that a word is one search and not one per letter. */
export function scheduleOnlineSearch(rawQuery: string, delayMs = 500) {
  clearSearchTimer();
  const q = rawQuery.trim();
  if (q.length < 2) {
    clearResults();
    return;
  }
  searchDebounceTimer = setTimeout(() => {
    searchDebounceTimer = undefined;
    performOnlineSearch(q);
  }, delayMs);
}

export function showSearchKind(kind: SearchKind) {
  if (kind === searchKind()) return;
  batch(() => {
    searchKind.set(kind);
    searchResults.set(null);
  });
  performOnlineSearch(searchQuery() || activeSearchFilter() || "");
}

export const trackMap = computed(() => {
  const map = new Map<string, Track>();
  for (const t of queuedTracks()) map.set(t.id, t);
  for (const t of tracks()) map.set(t.id, t);
  return map;
});

export function getTrack(id: string): Track | undefined {
  return trackMap().get(id);
}

export const recentTracks = computed<Track[]>(() => {
  const map = trackMap();
  return recentPlayedIds()
    .map((id) => map.get(id))
    .filter((t): t is Track => Boolean(t));
});

export const mostPlayedTracks = computed<Track[]>(() => {
  return tracks()
    .filter((t) => t.plays > 0)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 8);
});

/** For someone who has not played much yet. */
export const songsToTry = computed<Track[]>(() => {
  const map = trackMap();
  return INITIAL_TRACKS.map((t) => map.get(t.id) ?? t)
    .filter((t) => t.plays === 0)
    .reverse()
    .slice(0, 8);
});

export const likedTracks = computed<Track[]>(() => {
  const map = trackMap();
  return likedIds()
    .map((id) => map.get(id))
    .filter((t): t is Track => Boolean(t));
});

export const localTracks = computed<Track[]>(() => tracks().filter((t) => t.isLocal));

export const formattedListenedTime = computed(() => formatHoursMinutes(totalListenedSeconds()));

export function isLiked(trackId: string): boolean {
  return likedIds().includes(trackId);
}

export function toggleLike(trackId: string) {
  const existed = likedIds().includes(trackId);
  likedIds.update((ids) => (existed ? ids.filter((id) => id !== trackId) : [trackId, ...ids]));
  showToast(existed ? "Removed from Liked songs" : "Saved to Liked songs");
  persistLibrary();
}

export function toggleDownload(trackId: string) {
  const existed = downloadedIds().includes(trackId);
  downloadedIds.update((ids) => (existed ? ids.filter((id) => id !== trackId) : [...ids, trackId]));
  showToast(existed ? "Removed download" : "Saved for offline listening");
  persistLibrary();
}

export function recordPlay(trackId: string) {
  batch(() => {
    recentPlayedIds.update((ids) => [trackId, ...ids.filter((id) => id !== trackId)].slice(0, MAX_RECENTS));
    tracks.update((list) => list.map((t) => (t.id === trackId ? { ...t, plays: t.plays + 1 } : t)));
    totalPlays.update((n) => n + 1);
  });
  persistLibrary();
}

export function createPlaylist(name: string, description = "") {
  const trimmed = name.trim();
  if (!trimmed) return;
  const next: Playlist = {
    id: `pl-${Date.now()}`,
    name: trimmed,
    description: description.trim() || "Custom playlist",
    trackIds: [],
    createdAt: Date.now(),
  };
  playlists.update((list) => [next, ...list]);
  showToast(`Created "${trimmed}"`);
  persistLibrary();
}

export function addTrackToPlaylist(playlistId: string, trackId: string) {
  playlists.update((list) =>
    list.map((pl) =>
      pl.id === playlistId && !pl.trackIds.includes(trackId)
        ? { ...pl, trackIds: [...pl.trackIds, trackId] }
        : pl,
    ),
  );
  const pl = playlists().find((p) => p.id === playlistId);
  if (pl) showToast(`Added to ${pl.name}`);
  persistLibrary();
}

export function addSearchHistory(term: string) {
  const trimmed = term.trim();
  if (!trimmed) return;
  searchHistory.update((list) =>
    [trimmed, ...list.filter((i) => i.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8),
  );
  persistLibrary();
}

export function removeSearchHistory(term: string) {
  searchHistory.update((list) => list.filter((i) => i !== term));
  persistLibrary();
}

export function resetLocalStats() {
  totalPlays.set(0);
  totalListenedSeconds.set(0);
  tracks.update((list) => list.map((t) => (t.plays > 0 ? { ...t, plays: 0 } : t)));
  showToast("Local listening stats cleared");
  persistLibrary();
}

const LOCAL_VARIANTS: ArtVariant[] = [
  "indigoWave",
  "cyanEclipse",
  "amberMist",
  "emeraldGlow",
  "violetRain",
  "nightRoad",
];

function stripExt(name: string): string {
  return name
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

export async function importLocalAudioFiles(mode: "files" | "folder") {
  try {
    const picked = await pickSongs(mode);
    if (!picked) return;

    const added: Track[] = [];
    for (const f of picked) {
      const base = stripExt(f.name);
      const parts = base.split(" - ");
      const artist = parts.length > 1 ? parts[0].trim() : "Local File";
      const title = parts.length > 1 ? parts.slice(1).join(" - ").trim() : base;
      added.push({
        id: `local-${Date.now()}-${added.length}`,
        title: title || f.name,
        artist,
        album: f.relativePath ? f.relativePath.split("/")[0] : "From device",
        duration: 210,
        genre: "Local",
        moods: ["Chill"],
        plays: 0,
        artVariant: LOCAL_VARIANTS[added.length % LOCAL_VARIANTS.length],
        accentColors: ["#38bdf8", "#1e293b", "#172536"],
        audioUrl: f.url,
        source: "local",
        streamResolved: true,
        isLocal: true,
        fileSizeBytes: f.size,
        sourceLabel: f.relativePath || f.name,
      });
    }

    if (added.length === 0) {
      showToast("No supported audio files found");
      return;
    }

    tracks.update((list) => [...added, ...list]);
    showToast(`Imported ${added.length} local ${added.length === 1 ? "track" : "tracks"}`);
  } catch {
    showToast("Picker unavailable on this platform");
  }
}

/** What is worth keeping of a song: its stream expires, and its lyrics are looked up again. */
export function songToKeep(track: Track): Track {
  const {
    audioUrl: _url,
    userAgent: _agent,
    streamResolved: _resolved,
    lyrics: _lyrics,
    lyricsLoaded: _loaded,
    lyricsSync: _sync,
    lyricsSource: _source,
    ...song
  } = track;
  return song;
}

export function persistLibrary() {
  const listed = new Set([
    ...recentPlayedIds(),
    ...likedIds(),
    ...downloadedIds(),
    ...playlists().flatMap((p) => p.trackIds),
  ]);
  const payload: SavedLibrary = {
    version: 2,
    likedIds: likedIds(),
    playlists: playlists(),
    downloadedIds: downloadedIds(),
    searchHistory: searchHistory(),
    totalPlays: totalPlays(),
    totalListenedSeconds: Math.floor(totalListenedSeconds()),
    recentPlayedIds: recentPlayedIds(),
    // The app may read the files the user picked only until it is closed
    songs: [...trackMap().values()]
      .filter((t) => !t.isLocal && (t.plays > 0 || listed.has(t.id)))
      .map(songToKeep),
  };
  Storage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(payload)).catch(() => {});
}

/** Puts songs back that were kept, without losing what the app knows of them by now. */
export function restoreSongs(songs: Track[]) {
  tracks.update((list) => {
    const known = new Map(list.map((t) => [t.id, t]));
    const kept = new Map(songs.map((t) => [t.id, t]));
    return [
      ...songs.filter((t) => !known.has(t.id)),
      ...list.map((t) => ({ ...t, ...kept.get(t.id) })),
    ];
  });
}

export async function hydrateLibrary() {
  try {
    const raw = await Storage.getItem(STORAGE_LIBRARY_KEY);
    if (!raw) return;
    const saved = withoutPresets(JSON.parse(raw) as Partial<SavedLibrary>);
    batch(() => {
      if (Array.isArray(saved.songs)) restoreSongs(saved.songs);
      if (Array.isArray(saved.likedIds)) likedIds.set(saved.likedIds);
      if (Array.isArray(saved.playlists)) playlists.set(saved.playlists);
      if (Array.isArray(saved.downloadedIds)) downloadedIds.set(saved.downloadedIds);
      if (Array.isArray(saved.searchHistory)) searchHistory.set(saved.searchHistory);
      if (typeof saved.totalPlays === "number") totalPlays.set(saved.totalPlays);
      if (typeof saved.totalListenedSeconds === "number") {
        totalListenedSeconds.set(saved.totalListenedSeconds);
      }
      if (Array.isArray(saved.recentPlayedIds)) recentPlayedIds.set(saved.recentPlayedIds);
    });
  } catch {}
}
