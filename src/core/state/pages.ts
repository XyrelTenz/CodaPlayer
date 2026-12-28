import { batch, signal } from "nsh";
import { backendPage } from "../services/audioBackend";
import type { MediaItem, MediaPage } from "../types/media";
import type { ViewId } from "../types/music";
import { activeView } from "./ui";

export interface OpenPage {
  item: MediaItem;
  /** The place it was opened from, which hands its artwork over to the page. */
  from: string;
}

/** The artists, albums and playlists opened on top of each other, the last one showing. */
export const openPages = signal<OpenPage[]>([]);
export const pageContents = signal<Record<string, MediaPage | "loading" | "missing">>({});

const ARTWORK_TRAVEL_MS = 360;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export async function loadPage(id: string) {
  const known = pageContents()[id];
  if (known && known !== "missing") return;
  pageContents.update((all) => ({ ...all, [id]: "loading" }));
  // Content drawn in while the artwork is still on its way there would hold it up
  const [page] = await Promise.all([backendPage(id), wait(ARTWORK_TRAVEL_MS)]);
  pageContents.update((all) => ({ ...all, [id]: page ?? "missing" }));
}

export function openPage(item: MediaItem, from: string) {
  if (openPages().at(-1)?.item.id === item.id) return;
  openPages.update((pages) => [...pages, { item, from }]);
  loadPage(item.id);
}

export function closePage() {
  openPages.update((pages) => pages.slice(0, -1));
}

/** Shows a main screen, closing the pages over it. */
export function showView(view: ViewId) {
  batch(() => {
    openPages.set([]);
    activeView.set(view);
  });
}
