import type { Playlist, Track } from "../types/music";

export interface SavedLibrary {
  /** Missing in what versions up to 1.2.2 saved. */
  version?: number;
  likedIds: string[];
  playlists: Playlist[];
  downloadedIds: string[];
  searchHistory: string[];
  totalPlays: number;
  totalListenedSeconds: number;
  recentPlayedIds: string[];
  /** The songs that the lists above name, and those with plays. */
  songs?: Track[];
}

/** What versions up to 1.2.2 showed as history before there was any, and saved along with it. */
const PRESET = {
  recentPlayedIds: [
    "far-away",
    "waste-of-time",
    "stay",
    "the-only-exception",
    "baby-blue-eyes",
    "take-me-as-i-am",
    "i-live-my-life-for-you",
    "tongue-tied",
  ],
  searchHistory: ["tonight", "darkside", "remisicing"],
  totalPlays: 64,
  totalListenedSeconds: 3 * 3600 + 33 * 60,
};

/** New entries go first, so what is left of the presets is at the end, in their order. */
function withoutPresetEnd(list: string[], preset: string[]): string[] {
  let end = list.length;
  let from = preset.length;
  while (end > 0) {
    const at = preset.lastIndexOf(list[end - 1], from - 1);
    if (from === 0 || at === -1) break;
    from = at;
    --end;
  }
  return list.slice(0, end);
}

/** Leaves only what the user did. */
export function withoutPresets(saved: Partial<SavedLibrary>): Partial<SavedLibrary> {
  if (saved.version) return saved;
  return {
    ...saved,
    recentPlayedIds: withoutPresetEnd(saved.recentPlayedIds ?? [], PRESET.recentPlayedIds),
    searchHistory: withoutPresetEnd(saved.searchHistory ?? [], PRESET.searchHistory),
    totalPlays: Math.max(0, (saved.totalPlays ?? 0) - PRESET.totalPlays),
    totalListenedSeconds: Math.max(
      0,
      (saved.totalListenedSeconds ?? 0) - PRESET.totalListenedSeconds,
    ),
  };
}
