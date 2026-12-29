# <img src="packaging/icon.svg" width="48" height="48" alt="" align="absmiddle"> CodaPlayer

An OLED-dark music player with synced lyrics for Linux and Android, built with **NSH** and **Rust**.

## Preview

| Home | Now Playing (Lyrics) |
| --- | --- |
| ![Home](previews/screenshots/home.jpg) | ![Now Playing Lyrics](previews/screenshots/now-playing-lyrics.jpg) |

| Now Playing (Queue) | Library |
| --- | --- |
| ![Now Playing Queue](previews/screenshots/now-playing-queue.jpg) | ![Library](previews/screenshots/library.jpg) |

| Home | Player | Search | Library |
| --- | --- | --- | --- |
| ![Home on a phone](previews/screenshots/mobile-home.jpg) | ![Player on a phone](previews/screenshots/mobile-player.jpg) | ![Search on a phone](previews/screenshots/mobile-search.jpg) | ![Library on a phone](previews/screenshots/mobile-library.jpg) |

## What it does

- Finds songs, videos, albums, artists and playlists, and plays them in full
- Shows synced lyrics that light up word by word where the source has the timing
- Takes its colors from the cover of the song that plays
- Fits phones and narrow windows with a layout of its own: a floating tab bar, and a player you open and close with a swipe
- Keeps playing in the tray on Linux, with a 10-band equalizer

## Install

| | Needs |
| --- | --- |
| **Linux** (x86_64) | GTK 4.14 or newer and `mpv`: Ubuntu 24.04, Debian 13, Fedora 40, Arch, or anything as recent |
| **Android** | Android 8 or newer, on a 64-bit phone |

### Android

Download `CodaPlayer-…-android.apk` from the [latest release](https://github.com/XyrelTenz/CodaPlayer/releases/latest) and open it. Android asks you to allow installing apps from your browser the first time.

Not on Android yet: the equalizer, and controls in the notifications. Android may stop the music when the app has been in the background for long.

### Linux

**Any distribution**

```bash
curl -fsSL https://raw.githubusercontent.com/XyrelTenz/CodaPlayer/main/install.sh | sh
```

This installs it for your user only, without `sudo`: the app goes to `~/.local/opt/codaplayer`, with a `codaplayer` command and an entry in your app menu.

**Arch Linux**

```bash
git clone https://github.com/XyrelTenz/CodaPlayer.git
yay -Bi CodaPlayer/packaging/aur
# or
paru -Bi CodaPlayer/packaging/aur
```

### Updates

CodaPlayer tells you when a new version is out, and can remind you again in 24 hours.

- Installed with `curl`, it updates itself when you press **Install now**.
- Installed with `yay` or `paru`, run `git pull` in the cloned folder and the same command again.
- On Android, press **Download the update** and open the file. Your playlists and settings stay.

### Uninstall on Linux

```bash
curl -fsSL https://raw.githubusercontent.com/XyrelTenz/CodaPlayer/main/install.sh | sh -s -- --uninstall
# or, on Arch
yay -R codaplayer-bin
```

Your playlists and settings stay in `~/.local/share/xyrel.codaplayer`.

## Other tools it uses on Linux

| Tool | What it's for |
| --- | --- |
| `mpv` | Plays the music, with the 10-band equalizer |
| `ffprobe` | Optional: length of local files |
| `yt-dlp` | Recommended: finds the full song when the built-in lookup cannot |

## Shortcuts

`Space` Play/Pause · `Mod+K` / `Mod+F` Search · `Mod+B` Sidebar · `Mod+,` Settings · `Left`/`Right` 5 seconds back/forward · `Mod+Left`/`Right` Prev/Next · `Mod+L` Lyrics · `Esc` Close

## Build it yourself

You need the **NSH** CLI (`nsh`) and **Rust**.

```bash
git clone https://github.com/XyrelTenz/CodaPlayer.git
cd CodaPlayer
nsh dev     # run it
nsh test    # run the tests
nsh run --target android    # run it on a connected phone or an emulator
```

Android also needs the Android SDK and NDK, and Rust's Android targets (`rustup target add aarch64-linux-android`).

To make a release, set the new `version` in `nsh.json`, write `packaging/release-notes.md`, then run `packaging/release.sh` and follow what it prints. GitHub builds the Linux archive (`.github/workflows/linux.yml`), so it needs the `gh` command, and the update and Android signing keys in `~/.config/codaplayer-release`.

## Disclaimer

CodaPlayer is an unofficial personal/educational project with no warranty. It does not host, store, or distribute music — everything is fetched from third-party services when you play or search, and those services can change or stop working at any time. Support the artists you listen to.
