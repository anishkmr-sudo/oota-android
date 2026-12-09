# Oota (user app) for Android

One screen for gym members: log what you ate by photo or text, see calories, protein, carbs and fat
against your daily target, and send each meal (photo plus details) to your trainer.
A separate trainer app is planned.

## How it works
- **Macro calculator** at the top: today's calories and macros against your target (set from weight and goal
  in Settings ⚙, or typed in).
- **What did you eat?** Snap a photo, pick one from the gallery, or type it. Tap Calculate to see each food's
  calories and macros. Then **Save and send to trainer** or **Save only**.
- **Today's food** lists each meal with its photo; **Send** shares it again.
- Sending opens the phone's share sheet (pick WhatsApp and your trainer). The photo goes with the meal's
  nutrition and your day so far as the caption.
- With a Claude API key (Settings), Oota reads photos and free text itself (`web/ai.js`, Claude Opus 5.5 at low effort).
  Without one, it uses a built-in food list, so type the foods by name.
- Everything is saved on the phone only.

## Code
- `web/index.html`, `web/app.js`, `web/food.js`: the screen. `web/ai.js`: Claude API calls (bundled by esbuild).
- `app/src/main/java/app/oota/`: the Android shell (WebView, camera, file storage, sharing).

## Build
Pushing to `main` on GitHub builds the APK (`.github/workflows/build-apk.yml`) and publishes it as a release.
Locally (Node 18+, JDK 17+, Android SDK): `./build.sh`.
Optional secrets `OOTA_KEYSTORE_B64` and `OOTA_KEYSTORE_PASS` make signed release builds, so updates install over old versions.

## Install on a phone
Open the APK from the GitHub release on the phone, allow "install unknown apps" if asked, tap Install.
