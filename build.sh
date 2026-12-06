#!/usr/bin/env bash
# Builds the Oota APK. Needs Node 18+, JDK 17+ and the Android SDK (ANDROID_HOME).
# Usage: ./build.sh [path/to/prototype/index.html]
# With OOTA_KEYSTORE_PASS set (and OOTA_KEYSTORE pointing at the key file) it makes a signed
# release APK; otherwise a debug APK, which installs fine but can't be updated by a later release build.
set -euo pipefail
cd "$(dirname "$0")"
SRC="${1:-web/index.html}"
WWW=app/src/main/assets/www
rm -rf "$WWW"; mkdir -p "$WWW/fonts"
(cd web && npm ci --silent)
node web/patch.mjs "$SRC" "$WWW/index.html"
web/node_modules/.bin/esbuild web/ai.js --bundle --minify --format=iife --target=chrome80 --outfile="$WWW/ai.js"
cp web/fonts.css "$WWW/"
for f in baloo-2/files/baloo-2-latin-600-normal baloo-2/files/baloo-2-latin-800-normal inter/files/inter-latin-400-normal inter/files/inter-latin-500-normal inter/files/inter-latin-600-normal; do
  cp "web/node_modules/@fontsource/$f.woff2" "$WWW/fonts/"
done
if [ -n "${OOTA_KEYSTORE_PASS:-}" ]; then TASK=assembleRelease; else TASK=assembleDebug; fi
./gradlew --no-daemon -q "$TASK"
find app/build/outputs/apk -name "*.apk" -exec ls -l {} \;
