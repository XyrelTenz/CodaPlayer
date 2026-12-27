# CodaPlayer

An OLED-dark desktop music player built with **NSH** and **Rust**.

> [!WARNING]
> CodaPlayer is still early/experimental — expect bugs.

## Preview

| Home | Now Playing (Lyrics) |
| --- | --- |
| ![Home](docs/screenshots/home.jpg) | ![Now Playing Lyrics](docs/screenshots/now-playing-lyrics.jpg) |

| Now Playing (Queue) | Library |
| --- | --- |
| ![Now Playing Queue](docs/screenshots/now-playing-queue.jpg) | ![Library](docs/screenshots/library.png) |

## Run it

You need the **NSH** CLI (`nsh`) and **Rust** installed.

```bash
git clone https://github.com/XyrelTenz/CodaPlayer.git
cd CodaPlayer
nsh dev
```

Run tests:

```bash
nsh test
```

## Optional tools

CodaPlayer works without these, but they unlock native playback and fallbacks:

| Tool | What it's for |
| --- | --- |
| `mpv` | Native audio playback & 10-band equalizer |
| `ffprobe` | Duration probing for local files |
| `yt-dlp` | Fallback stream lookup if in-process providers fail |

## Shortcuts

`Space` Play/Pause · `Mod+K` / `Mod+F` Search · `Mod+B` Sidebar · `Mod+,` Settings · `Mod+Left`/`Right` Prev/Next · `Mod+L` Lyrics · `Esc` Close

## Disclaimer

CodaPlayer is an unofficial personal/educational project with no warranty. It does not host, store, or distribute music — everything is fetched from third-party services when you play or search, and those services can change or stop working at any time. Support the artists you listen to.

## Credits

Thanks to the open APIs and projects CodaPlayer talks to and builds on:
- **Lyrics:** LyricsPlus, lrc.red, BetterLyrics / Unison, Boidu Lyrics API, LRCLIB
- **Catalog:** YouTube Music (InnerTube), Audius, iTunes Search API
- **Stack:** NSH, Rust, Tokio, reqwest, serde, mpv
