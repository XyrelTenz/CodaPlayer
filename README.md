# <img src="packaging/icon.svg" width="48" height="48" alt="" align="absmiddle"> CodaPlayer

An OLED-dark desktop music player built with **NSH** and **Rust**.

> [!WARNING]
> CodaPlayer is still early/experimental — expect bugs.

## Preview

| Home | Now Playing (Lyrics) |
| --- | --- |
| ![Home](previews/screenshots/home.jpg) | ![Now Playing Lyrics](previews/screenshots/now-playing-lyrics.jpg) |

| Now Playing (Queue) | Library |
| --- | --- |
| ![Now Playing Queue](previews/screenshots/now-playing-queue.jpg) | ![Library](previews/screenshots/library.png) |

## Install

CodaPlayer is a desktop app for Linux (x86_64). It needs GTK 4.14 or newer and `mpv`: Ubuntu 24.04, Debian 13, Fedora 40, Arch, or anything as recent.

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

CodaPlayer tells you when a new version is out. Installed with `curl`, it updates itself when you press **Update**. Installed with `yay` or `paru`, run `git pull` in the cloned folder and the same command again.

### Uninstall

```bash
curl -fsSL https://raw.githubusercontent.com/XyrelTenz/CodaPlayer/main/install.sh | sh -s -- --uninstall
# or, on Arch
yay -R codaplayer-bin
```

Your playlists and settings stay in `~/.local/share/xyrel.codaplayer`.

## Other tools it uses

| Tool | What it's for |
| --- | --- |
| `mpv` | Plays the music, with the 10-band equalizer |
| `ffprobe` | Optional: length of local files |
| `yt-dlp` | Optional: finds a stream when the built-in lookup fails |

## Shortcuts

`Space` Play/Pause · `Mod+K` / `Mod+F` Search · `Mod+B` Sidebar · `Mod+,` Settings · `Mod+Left`/`Right` Prev/Next · `Mod+L` Lyrics · `Esc` Close

## Build it yourself

You need the **NSH** CLI (`nsh`) and **Rust**.

```bash
git clone https://github.com/XyrelTenz/CodaPlayer.git
cd CodaPlayer
nsh dev     # run it
nsh test    # run the tests
```

To make a release, set the new `version` in `nsh.json`, write `packaging/release-notes.md`, then run `packaging/release.sh` and follow what it prints.

## Disclaimer

CodaPlayer is an unofficial personal/educational project with no warranty. It does not host, store, or distribute music — everything is fetched from third-party services when you play or search, and those services can change or stop working at any time. Support the artists you listen to.
