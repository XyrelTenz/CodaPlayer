#!/bin/sh
# Builds everything a release needs into dist/, for the version in nsh.json, and points the AUR
# recipe at it. Publishes nothing: the command that does is printed at the end.
set -eu
cd "$(dirname "$0")/.."

KEY=${CODAPLAYER_UPDATE_KEY:-$HOME/.config/codaplayer-release/update.secret}
NOTES=packaging/release-notes.md
AUR=packaging/aur
REPO=XyrelTenz/CodaPlayer

[ -f "$KEY" ] || { echo "No update key at $KEY: apps refuse updates without it" >&2; exit 1; }
version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' nsh.json)
[ -n "$version" ] || { echo "No version in nsh.json" >&2; exit 1; }
archive=CodaPlayer-$version-linux-x86_64.tar.gz

rm -rf dist
mkdir dist

# In a container with older system libraries: built here, it would only run on systems as new as
# this one. This machine's Rust and NSH do the work; what they build is cached apart from ours.
cache=${XDG_CACHE_HOME:-$HOME/.cache}/codaplayer-release
mkdir -p "$cache/target" "$cache/home/.nsh"
docker build -q -t codaplayer-build - <packaging/Dockerfile >/dev/null
toolchain=$(rustc --print sysroot)
docker run --rm --user "$(id -u):$(id -g)" \
  -e HOME="$cache/home" -e CARGO_HOME="$HOME/.cargo" -e PATH="$toolchain/bin:$HOME/.nsh/bin:/usr/bin:/bin" \
  -v "$cache/home:$cache/home" -v "$HOME/.nsh:$cache/home/.nsh" -v "$HOME/.nsh:$HOME/.nsh" \
  -v "$toolchain:$toolchain:ro" \
  -v "$HOME/.cargo/registry:$HOME/.cargo/registry" -v "$HOME/.cargo/git:$HOME/.cargo/git" \
  -v "$PWD:$PWD" -v "$cache/target:$PWD/target" -w "$PWD" \
  codaplayer-build nsh package --target linux -o dist
# With "updater" in nsh.json the archive is named for its version and platform
[ -f "dist/$archive" ] || { echo "nsh package did not write dist/$archive" >&2; exit 1; }
nsh update-manifest --key "$KEY" --notes "$NOTES" -o dist \
  --base-url "https://github.com/$REPO/releases/download/v$version" "dist/$archive"
(cd dist && sha256sum "$archive" >SHA256SUMS)

sum=$(cut -d' ' -f1 dist/SHA256SUMS)
sed -i -e "s/^pkgver=.*/pkgver=$version/" -e "s/^pkgrel=.*/pkgrel=1/" \
  -e "s/^sha256sums=.*/sha256sums=('$sum')/" "$AUR/PKGBUILD"
(cd "$AUR" && makepkg --printsrcinfo >.SRCINFO)

echo
echo "Ready in dist/. Commit $AUR, push, then publish with:"
echo "  gh release create v$version --title 'CodaPlayer $version' --notes-file $NOTES \\"
echo "    dist/$archive dist/SHA256SUMS dist/latest.json dist/latest.json.sig"
