# Oota for Android

This is the Oota prototype packaged as an Android app. The screens are the same web page
(`web/index.html`, copied from `oota-prototype/index.html`), shown full screen inside a small native app.

## What changed from the web prototype
- **Data stays on the phone.** Meals, photos, profile and progress check-ins are saved as files in the app's
  private storage (no size cap from the browser). Uninstalling the app deletes them. There is no sync to a gym yet.
- **AI meal estimates are optional.** Without a key, Oota uses its built-in food list (type foods by name; no photos).
  With a Claude API key added under **Settings**, it reads meal photos and free text. Each estimate is billed to that
  Anthropic account. The key is stored on the phone only. Model: Claude Opus 5.5 at low effort (change `MODEL` in `web/ai.js`).
- **Camera or gallery** for meal and progress photos.
- **Trainer tab** shows the prototype's demo members (real trainer data needs a backend).
- Fonts are bundled, so it works offline (except AI estimates).

## Build it
Easiest: push this folder to a GitHub repository. The workflow in `.github/workflows/build-apk.yml`
builds the APK on every push and publishes it as a GitHub Release you can download on the phone.
Optional secrets `OOTA_KEYSTORE_B64` (base64 of a keystore with alias `oota`) and `OOTA_KEYSTORE_PASS` make it a signed
release build; without them it makes a debug build.

On your own computer (Node 18+, JDK 17+, Android SDK): `./build.sh`

To pick up later changes to the web prototype: `./build.sh ../oota-prototype/index.html`.
`web/patch.mjs` lists every edit made to the prototype and stops the build if one no longer fits.

## Install on a phone
1. Open the APK file on the phone (download it from the GitHub Release, or send it to yourself).
2. If asked, allow your browser or file app to "install unknown apps".
3. Tap Install, then open Oota.
