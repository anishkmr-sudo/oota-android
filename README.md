# Oota for Android

Oota as an Android app. The screens are a web page (`web/index.html`, started from the
`oota-prototype` page and now edited here directly), shown full screen inside a small native app.

## Trainer flow (no accounts yet)
1. Trainee logs meals by text or photo, then taps **Send to trainer** (My day). WhatsApp opens with the day's meals,
   macros and a code line starting `OOTA1.`.
2. Trainer copies that message, opens the **Trainer** tab and taps **Paste trainee update**. Oota shows the meals and
   macros and fills in a suggested workout for the next day (extra cardio capped at 45 min). The trainer edits it and
   taps **Send on WhatsApp**.
3. Trainee copies the trainer's message and taps **Paste plan from trainer**. That becomes the next day's workout.

## What changed from the web prototype
- **Data stays on the phone.** Meals, photos, profile and progress check-ins are saved as files in the app's
  private storage (no size cap from the browser). Uninstalling the app deletes them. There is no sync to a gym yet.
- **AI meal estimates are optional.** Without a key, Oota uses its built-in food list (type foods by name; no photos).
  With a Claude API key added under **Settings**, it reads meal photos and free text. Each estimate is billed to that
  Anthropic account. The key is stored on the phone only. Model: Claude Opus 5.5 at low effort (change `MODEL` in `web/ai.js`).
- **Camera or gallery** for meal and progress photos.
- **Trainer tab** lists trainees whose updates were pasted in (sample trainees until then).
- Fonts are bundled, so it works offline (except AI estimates).

## Build it
Easiest: push this folder to a GitHub repository. The workflow in `.github/workflows/build-apk.yml`
builds the APK on every push and publishes it as a GitHub Release you can download on the phone.
Optional secrets `OOTA_KEYSTORE_B64` (base64 of a keystore with alias `oota`) and `OOTA_KEYSTORE_PASS` make it a signed
release build; without them it makes a debug build.

On your own computer (Node 18+, JDK 17+, Android SDK): `./build.sh`


## Install on a phone
1. Open the APK file on the phone (download it from the GitHub Release, or send it to yourself).
2. If asked, allow your browser or file app to "install unknown apps".
3. Tap Install, then open Oota.
