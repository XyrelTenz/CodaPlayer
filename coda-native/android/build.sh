#!/bin/sh
# Builds playback.jar, the phone's player, which the app's package takes in. Run it after changing
# the Java files, and commit the jar: packaging the app then needs no JDK.
set -eu
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-$HOME/Android/Sdk}
classes=$(mktemp -d)
trap 'rm -rf "$classes"' EXIT
javac --release 11 -Xlint:all,-options -classpath "$SDK/platforms/android-35/android.jar" \
  -d "$classes" src/xyrel/codaplayer/*.java
# Dates and order fixed, so that the same sources give the same file
jar --create --file playback.jar --no-manifest --date=2020-01-01T00:00:00Z \
  -C "$classes" . -C . assets
