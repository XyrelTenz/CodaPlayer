import { Storage, computed, signal } from "nsh";
import { EQUALIZER_PRESETS } from "../data/catalog";
import { backendPlayerEq } from "../services/audioBackend";
import type { AppSettings } from "../types/settings";

const STORAGE_SETTINGS_KEY = "codaplayer.settings.v1";

export const DEFAULT_SETTINGS: AppSettings = {
  profileName: "You",
  avatarAccent: "#f59e0b",
  audioQuality: "Auto",
  transitionMode: "Gapless",
  eqPresetId: "off",
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  autoplay: true,
  normalizeVolume: true,
  hardwareMediaKeys: true,
  outputDevice: "System Default",
  lyricsBloom: true,
  ambientBackdrop: true,
  coverQuality: "Best",
  youtubeVideoMode: false,
  showTimestamps: false,
  startCollapsedSidebar: true,
  minimizeToTray: true,
  launchAtLogin: false,
  smoothScrolling: true,
  compactCards: false,
  accentTheme: "mono",
  discordRpc: false,
  lastFmScrobble: false,
  mcpServer: false,
  moduleYoutube: true,
  moduleLyrics: true,
  moduleLocalScanner: true,
  moduleSponsorBlock: false,
  mprisEnabled: true,
};

export const settings = signal<AppSettings>(DEFAULT_SETTINGS);

export const activeEqPreset = computed(() => {
  return (
    EQUALIZER_PRESETS.find((p) => p.id === settings().eqPresetId) ??
    EQUALIZER_PRESETS[0]
  );
});

export function updateSettings(patch: Partial<AppSettings>) {
  settings.update((s) => ({ ...s, ...patch }));
  if (patch.eqBands !== undefined || patch.normalizeVolume !== undefined) {
    const cur = settings();
    backendPlayerEq(cur.eqBands, cur.normalizeVolume).catch(() => {});
  }
  persistSettings();
}

export function applyEqPreset(presetId: string) {
  const preset =
    EQUALIZER_PRESETS.find((p) => p.id === presetId) ?? EQUALIZER_PRESETS[0];
  updateSettings({ eqPresetId: preset.id, eqBands: [...preset.gains] });
}

export function setEqBand(index: number, dbValue: number) {
  const clamped = Math.max(-12, Math.min(12, Math.round(dbValue * 2) / 2));
  const next = settings().eqBands.map((v, i) => (i === index ? clamped : v));
  updateSettings({ eqPresetId: "custom", eqBands: next });
}

export function persistSettings() {
  Storage.setItem(
    STORAGE_SETTINGS_KEY,
    JSON.stringify({ ...settings(), timestampsDefaultV2: true }),
  ).catch(() => {});
}

export async function hydrateSettings() {
  try {
    const raw = await Storage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<AppSettings> & {
      timestampsDefaultV2?: boolean;
    };
    const nextShowTimestamps = saved.timestampsDefaultV2
      ? (saved.showTimestamps ?? false)
      : false;
    settings.set({
      ...DEFAULT_SETTINGS,
      ...saved,
      showTimestamps: nextShowTimestamps,
    });
  } catch {
    // ignore
  }
}
