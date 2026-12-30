#!/bin/sh
# Builds everything a release needs into dist/, for the version in nsh.json, and points the AUR
# recipe at it. Publishes nothing: the command that does is printed at the end.
set -eu
cd "$(dirname "$0")/.."

KEYS=$HOME/.config/codaplayer-release
KEY=${CODAPLAYER_UPDATE_KEY:-$KEYS/update.secret}
# Every APK must be signed with the same key: phones refuse an update signed with another one
KEYSTORE=$KEYS/android.keystore
KEYSTORE_PASSWORD_FILE=$KEYS/android.password
NOTES=packaging/release-notes.md
AUR=packaging/aur
REPO=XyrelTenz/CodaPlayer

[ -f "$KEY" ] || { echo "No update key at $KEY: apps refuse updates without it" >&2; exit 1; }
[ -f "$KEYSTORE" ] && [ -f "$KEYSTORE_PASSWORD_FILE" ] || { echo "No Android signing key in $KEYS" >&2; exit 1; }
version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' nsh.json)
[ -n "$version" ] || { echo "No version in nsh.json" >&2; exit 1; }
archive=CodaPlayer-$version-linux-x86_64.tar.gz
# As NSH names it: from the name, the manifest knows which phones it is for
apk=CodaPlayer-$version-android-aarch64.apk
downloads=https://github.com/$REPO/releases/download/v$version

rm -rf dist
mkdir dist

# On GitHub's Ubuntu, with older system libraries: built here, it would only run on systems as new
# as this one
commit=$(git rev-parse HEAD)
[ "$(git ls-remote origin refs/heads/main | cut -f1)" = "$commit" ] || { echo "Push this commit to main first" >&2; exit 1; }
run_of() {
  gh run list --repo "$REPO" --workflow linux.yml --commit "$commit" --limit 1 \
    --json databaseId,conclusion --jq '.[] | select(.conclusion == "" or .conclusion == "success") | .databaseId'
}
run=$(run_of)
if [ -z "$run" ]; then
  gh workflow run linux.yml --repo "$REPO" --ref main
  while [ -z "$run" ]; do sleep 5; run=$(run_of); done
fi

# An APK does not depend on this system's libraries, so it is built here meanwhile
NSH_KEYSTORE_PASSWORD=$(cat "$KEYSTORE_PASSWORD_FILE") nsh package --target android --abi arm64-v8a \
  --keystore "$KEYSTORE" --key-alias codaplayer -o dist/android
mv "dist/android/$apk" "dist/$apk"

gh run watch "$run" --repo "$REPO" --exit-status --interval 20 >/dev/null
gh run download "$run" --repo "$REPO" --name linux --dir dist
[ -f "dist/$archive" ] || { echo "The Linux build is not of version $version" >&2; exit 1; }

# Phones install the APK from within the app. Up to 1.2.2 they cannot: those get the link
nsh update-manifest --key "$KEY" --notes "$NOTES" -o dist \
  --base-url "$downloads" --link "android=$downloads/$apk" "dist/$archive" "dist/$apk"
(cd dist && sha256sum "$archive" "$apk" >SHA256SUMS)

sum=$(cut -d' ' -f1 dist/SHA256SUMS | head -n 1)
sed -i -e "s/^pkgver=.*/pkgver=$version/" -e "s/^pkgrel=.*/pkgrel=1/" \
  -e "s/^sha256sums=.*/sha256sums=('$sum')/" "$AUR/PKGBUILD"
(cd "$AUR" && makepkg --printsrcinfo >.SRCINFO)

echo
echo "Ready in dist/. Commit $AUR, push, then publish with:"
echo "  gh release create v$version --title 'CodaPlayer $version' --notes-file $NOTES \\"
echo "    dist/$archive dist/$apk dist/SHA256SUMS dist/latest.json dist/latest.json.sig"
