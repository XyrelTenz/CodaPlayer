# CodaPlayer

An OLED-dark desktop music player built with **NSH** (TypeScript/JSX) and an in-process **Rust** native extension (`coda-native`) powered by `mpv`. Features expressive pill-to-teardrop-to-flower transitions, dynamic album-art palettes, depth-of-field synced lyrics, online streaming search, and a 10-band equalizer.

## Preview

### Home
![Home screen showing hero banner, floating top-center player pill, collapsible sidebar rail, and track shelves](docs/screenshots/home.jpg)

### Now Playing — Synced Lyrics
![Now Playing split view with full-bleed artwork feathered into blurred synced lyrics](docs/screenshots/now-playing-lyrics.jpg)

### Now Playing — Queue
![Now Playing split view with active track and Playing next queue panel](docs/screenshots/now-playing-queue.jpg)

### Library
![Library screen with tabs, monthly listening stats card, quick cards, and recently played list](docs/screenshots/library.png)

## Features

- **Expressive Now Playing transition:** The floating player pill condenses into a Matugen-tinted teardrop, drops to center, and morphs into a rotating 6-petal flower that expands smoothly across the viewport into the full Now Playing view.
- **Dynamic palettes:** Derives track-matched accent, surface tint, and lyric glow colors directly from each track's artwork (`src/core/utils/matugen.ts`).
- **Synced lyrics & depth-of-field view:** Line- and word-level timing with LRC/TTML parsing, interlude dot indicators, click-to-seek, auto-scroll (pauses briefly while you scroll manually), and soft blur on inactive lines. Backed by LyricsPlus, lrc.red, Boidu, BetterLyrics, and LRCLIB.
- **In-process native audio & catalog (`ext/coda-native`):**
  - `mpv` IPC playback engine with 10-band equalizer presets, peak limiter/normalization toggle, and pipelined track loading.
  - Unified search and stream resolution across YouTube Music (InnerTube), Audius (full-length tracks & trending feed), and iTunes (30s previews & artwork), with `yt-dlp` as an optional fallback.
- **Library & local files:** Playlists, liked songs, listening history/stats, moods & genres browsing, and local audio import (`mp3`, `m4a`, `wav`, `aac`, `flac`, `ogg`).
- **Responsive layout:** Adapts across desktop, tablet, and compact viewports (top-center pill moves to a bottom dock below `560px`; Now Playing switches from split to stacked layout below `820px`).

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause (when not typing) |
| `Mod+K` / `Mod+F` | Open Search |
| `Mod+B` | Toggle sidebar rail |
| `Mod+,` | Open Settings (Audio Lab) |
| `Mod+Left` / `Mod+Right` | Previous / next track |
| `Mod+L` | Open Now Playing on Lyrics |
| `Esc` | Close active modal, menu, popover, or Now Playing |

## Project Structure

```text
.
├── App.tsx                       # App entry point
├── App.test.tsx                  # NSH UI & viewport tests
├── nsh.json                      # App manifest & capabilities
├── src/
│   ├── app/AppShell.tsx          # Layout shell, keybindings & overlays
│   ├── core/
│   │   ├── data/                 # Built-in catalog & theme presets
│   │   ├── motion/               # Springs, easing presets & presence helpers
│   │   ├── services/             # Native bridge, music API & lyrics engine
│   │   ├── state/                # Reactive signals (playback, library, settings, UI)
│   │   └── utils/                # Time formatting & Matugen palette derivation
│   ├── features/
│   │   ├── chrome/               # FloatingPlayerPill, SidebarDrawer, WindowControls
│   │   ├── folders/              # Local device files screen
│   │   ├── home/                 # Hero carousel & track shelves
│   │   ├── library/              # Stats card, tabs & playlists
│   │   ├── now-playing/          # NowPlayingSheet, flower morph & actions menu
│   │   ├── search/               # Online + local search, moods & genres
│   │   └── settings/             # Settings modal & Audio Lab EQ pane
│   └── shared/                   # AlbumArt, Icons & modal overlays
├── ext/coda-native/              # In-process Rust native extension
│   └── src/
│       ├── audio/                # mpv IPC engine & EQ filter chain
│       ├── lyrics/               # Rust lyrics parsers & providers
│       ├── providers/            # InnerTube, Audius, iTunes & resolve cache
│       ├── lib.rs                # AudioEngine & MusicCatalog NSH modules
│       ├── config.rs             # Binary detection & user-agent config
│       └── models.rs             # Shared DTOs
└── docs/screenshots/             # README preview images
```

## Prerequisites

- NSH CLI (`nsh`) and Rust toolchain (for building `ext/coda-native`)
- **Optional runtime tools:**
  - `mpv` — native audio playback & 10-band EQ (falls back to built-in `AudioPlayer` / preview clock if unavailable)
  - `ffmpeg` / `ffprobe` — local media duration probing
  - `yt-dlp` — fallback stream resolver if in-process providers fail

## Running & Testing

Run the test suite (also builds and tests `ext/coda-native`):

```bash
nsh test
```

Launch the desktop app in development mode:

```bash
nsh dev
```
