#!/bin/sh
# Installs or updates CodaPlayer for the current user:
#   curl -fsSL https://raw.githubusercontent.com/XyrelTenz/CodaPlayer/main/install.sh | sh
# Removes it, keeping playlists and settings:
#   curl -fsSL https://raw.githubusercontent.com/XyrelTenz/CodaPlayer/main/install.sh | sh -s -- --uninstall
set -eu

APP_ID=xyrel.codaplayer
RELEASE_URL=${CODAPLAYER_RELEASE_URL:-https://github.com/XyrelTenz/CodaPlayer/releases/latest/download}
DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}
APP_DIR=$HOME/.local/opt/codaplayer
BIN=$HOME/.local/bin/codaplayer
DESKTOP=$DATA_HOME/applications/$APP_ID.desktop
ICONS=$DATA_HOME/icons/hicolor
ICON=$ICONS/256x256/apps/$APP_ID.png

say() { printf '%s\n' "$*"; }
fail() { printf 'codaplayer: %s\n' "$*" >&2; exit 1; }

refresh_menu() {
  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database -q "$DATA_HOME/applications" 2>/dev/null || true
  fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -qtf "$ICONS" 2>/dev/null || true
  fi
}

uninstall() {
  rm -rf "$APP_DIR"
  rm -f "$BIN" "$DESKTOP" "$ICON"
  refresh_menu
  say "CodaPlayer is removed. Your playlists and settings are still in $DATA_HOME/$APP_ID."
}

missing_libraries() {
  ldd "$1" 2>/dev/null | awk '/not found/ { print $1 }' | sort -u
}

install() {
  [ "$(uname -s)" = Linux ] || fail "only Linux is supported for now"
  [ "$(uname -m)" = x86_64 ] || fail "only x86_64 is supported for now, this is $(uname -m)"
  for tool in curl tar sha256sum; do
    command -v "$tool" >/dev/null 2>&1 || fail "$tool is needed to install"
  done

  mkdir -p "${APP_DIR%/*}" "${BIN%/*}" "${DESKTOP%/*}" "${ICON%/*}"
  # Next to the app, so that moving it into place is one rename
  tmp=$(mktemp -d "${APP_DIR%/*}/.codaplayer.XXXXXX")
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' HUP INT TERM

  say "Downloading CodaPlayer..."
  curl -fsSL "$RELEASE_URL/SHA256SUMS" -o "$tmp/SHA256SUMS" ||
    fail "could not reach the latest release"
  archive=$(awk '$2 ~ /-linux-x86_64\.tar\.gz$/ { print $2; exit }' "$tmp/SHA256SUMS")
  case $archive in
    '' | */*) fail "the latest release has no Linux archive" ;;
  esac
  curl -fL --progress-bar "$RELEASE_URL/$archive" -o "$tmp/$archive" ||
    fail "the download failed"
  (cd "$tmp" && grep -F " $archive" SHA256SUMS | sha256sum -c - >/dev/null 2>&1) ||
    fail "the download is damaged, please try again"

  mkdir "$tmp/app"
  tar -xzf "$tmp/$archive" -C "$tmp/app" --strip-components=1
  [ -x "$tmp/app/CodaPlayer" ] || fail "the archive has no CodaPlayer program"

  [ ! -e "$APP_DIR" ] || mv "$APP_DIR" "$tmp/old"
  mv "$tmp/app" "$APP_DIR"
  ln -sfn "$APP_DIR/CodaPlayer" "$BIN"
  # A link, so the icon changes along with an update made from inside the app
  ln -sf "$APP_DIR/$APP_ID.png" "$ICON"
  sed -e "s|^Exec=[^ ]*|Exec=\"$APP_DIR/CodaPlayer\"|" -e '/^Icon=/d' -e '/^Categories=/d' \
    "$APP_DIR/$APP_ID.desktop" >"$DESKTOP"
  printf '%s\n' "Icon=$APP_ID" 'Categories=AudioVideo;Audio;Player;' \
    'Comment=Music player with synced lyrics' 'Keywords=music;lyrics;player;songs;' >>"$DESKTOP"
  refresh_menu

  say "CodaPlayer is installed. Open it from your app menu, or run: codaplayer"
  case ":$PATH:" in
    *":${BIN%/*}:"*) ;;
    *) say "To run it by name, add ${BIN%/*} to your PATH." ;;
  esac
  libraries=$(missing_libraries "$APP_DIR/CodaPlayer")
  if [ -n "$libraries" ]; then
    say "It needs these libraries from your distribution first:"
    say "$libraries"
  fi
  command -v mpv >/dev/null 2>&1 || say "Install mpv too: CodaPlayer plays music through it."
}

case ${1:-} in
  '') install ;;
  --uninstall) uninstall ;;
  *) fail "unknown option $1" ;;
esac
