import { readdir, stat } from "fs/promises";
import { Picker } from "nsh";
import { FileDialog } from "nsh/desktop";
import { isMobile } from "../state/ui";

const EXTENSIONS = ["mp3", "m4a", "wav", "aac", "flac", "ogg", "opus"];
const MAX_FILES = 50;
/** Folders within folders are looked into this deep: artist, album, disc. */
const MAX_DEPTH = 4;

export interface LocalFile {
  name: string;
  /** From the picked folder on, starting with its name. */
  relativePath?: string;
  size?: number;
  url?: string;
}

const isSong = (name: string) => EXTENSIONS.some((ext) => name.toLowerCase().endsWith(`.${ext}`));

/** A path as an address, with every character of it that means something in one escaped. */
const fileUrl = (path: string) => `file://${path.split("/").map(encodeURIComponent).join("/")}`;

async function songsIn(path: string, relative: string, found: LocalFile[], depth = 0) {
  for (const name of await readdir(path)) {
    if (found.length >= MAX_FILES) return;
    if (name.startsWith(".")) continue;
    const at = `${path}/${name}`;
    const relativePath = `${relative}/${name}`;
    if (isSong(name)) {
      const size = await stat(at).then((s) => s.size, () => undefined);
      found.push({ name, relativePath, size, url: fileUrl(at) });
    } else if (depth < MAX_DEPTH) {
      // Whatever is no folder, or may not be read, is passed over
      await songsIn(at, relativePath, found, depth + 1).catch(() => {});
    }
  }
}

/** The songs the user picks, or `null` when they pick nothing. Phones have no folders to pick. */
export async function pickSongs(mode: "files" | "folder"): Promise<LocalFile[] | null> {
  if (mode === "folder" && !isMobile()) {
    const folder = await FileDialog.openFolder();
    if (!folder) return null;
    const path = folder.replace(/\/+$/, "");
    const found: LocalFile[] = [];
    await songsIn(path, path.split("/").pop() ?? "", found);
    return found;
  }
  const picked = await Picker.pickFiles({
    multiple: true,
    limit: MAX_FILES,
    filters: [{ name: "Audio files", extensions: EXTENSIONS }],
  });
  if (!picked || picked.length === 0) return null;
  return picked
    .filter((f) => isSong(f.name))
    .map((f) => ({
      name: f.name,
      size: f.size,
      url: f.file ? URL.createObjectURL(f.file) : undefined,
    }));
}
