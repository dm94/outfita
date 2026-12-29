# Outfita 1.9 Google Play release plan

Keep this file with the candidate. A check mark means that the step has been verified. Publication is a separate decision.

## Candidate evidence

The candidate was built locally from a clean npm installation. No store upload, public release or production rollout has taken place.

| Check            | Result                                                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JavaScript       | 177 tests in 19 suites passed. Type checks, lint, formatting, web build and npm audit passed.                                                                     |
| Android          | Release APK and AAB signed with the Outfita 1.8 certificate. Both include arm64-v8a and x86_64.                                                                   |
| Native packaging | 20 libraries and 62 ELF load segments per artifact. APK ZIP alignment, AAB configuration, bundletool validation, SDK levels and permission allowlist passed.      |
| Installation     | Installed a release APK and installed the device-specific splits generated from the AAB and signed locally. Play delivery is still untested.                      |
| Data             | Recovered three garments, photos, two outfits and a saved test key on upgrade. Exported JSON excluded the test key. Cleared local data and restored the export.   |
| Privacy          | Tested photo and outfit confirmation without sending real data. Mocked web suggestions respected cancellation. The browser forgot the API key on reload.          |
| Regression fixes | Recreating the activity on a font-size change no longer crashes. Settings opens a scrollable privacy screen. The software keyboard leaves focused inputs visible. |

## Engineering

- [x] Set application ID com.outfita, version 1.9 (4), minimum API 24, target and compile API 36. Check edge-to-edge layout and keyboards.
- [x] Remove unused camera and storage permissions. Check the merged manifest and system photo picker.
- [x] Protect API keys, disclose optional network requests, confirm AI transfers and offer local deletion.
- [x] Include an offline privacy policy and a support and privacy email link to support@deeme.dev.
- [ ] Verify in-app reporting for AI responses.
- [x] Build and verify signed APK and AAB files, including native 16 KB compatibility.
- [x] Run type checks, lint, formatting, unit tests, dependency audit and web build.
- [x] Test an isolated Android installation. Cover photos, suggestions, backups, settings, reset and navigation.
- [x] Test an upgrade from the signed 1.8 APK, large text, dark mode, keyboard input, gesture and three-button navigation on an isolated x86_64 API 37 emulator with 16 KB pages.
- [ ] Repeat on API 24 and API 36, including a physical arm64 phone. Check the system picker fallback, photo orientation, rotation, offline use and app resumption.

## Play listing

- [x] Prepare English copy, release notes, a 512 × 512 icon, a 1024 × 500 feature graphic and two to eight phone screenshots.
- [ ] Publish the privacy page at a stable HTTPS address. Confirm it works without login and matches the app.
- [ ] Verify delivery to support@deeme.dev and complete the Data safety, ads, content rating, app access, target audience and other applicable declarations.

## Console and rollout

- [ ] Register and verify the Play Console account if required. The registration fee is USD 25. Check availability of the package name and version code.
- [ ] Enroll in Play App Signing. For cross-store upgrades, import the existing app signing key using Google's secure export process. Keep a separate upload key and secure offline backups.
- [ ] Upload the signed AAB to internal testing. Review the pre-launch report and check installs from Play.
- [ ] For personal accounts created after November 13, 2023, complete a closed test with at least 12 continuously opted-in testers for 14 days. Record feedback and apply for production access.
- [ ] After approval, review countries, pricing, distribution and release notes before submitting to production. Monitor Android vitals and feedback.
- [ ] Optional after the first manual setup: use restricted Play credentials for internal testing uploads and keep production approval manual.

## Release procedure

1. Check the [target API policy](https://support.google.com/googleplay/android-developer/answer/16561298), [registration requirements](https://support.google.com/googleplay/android-developer/answer/6112435) and [testing rules](https://support.google.com/googleplay/android-developer/answer/14151465) before submission. Confirm Android developer verification in the account.
2. Review [listing text and Data safety worksheet](docs/play/listing.md), [icon](docs/play/icon.png), [feature graphic](docs/play/feature.png) and [seven phone screenshots](docs/play/screenshots). Use the PNG assets, not the editable SVG sources. Confirm that weather and AI providers permit the intended use.
3. Keep the contact in `src/domain/privacy.json` in sync with the store listing. Run `node scripts/build-privacy.js` and review [the static page](docs/privacy/index.html). To use GitHub Pages after pushing, select **Settings → Pages → Deploy from a branch → main → /docs**. Verify https://dm94.github.io/outfita/privacy/ without login before entering it in Play Console. The app renders the same text offline. The proposed URL is not yet a live policy.
4. Review the [AI content rules](https://support.google.com/googleplay/android-developer/answer/13985936). Current reporting opens a public GitHub issue with a generic title and no private data. This requires leaving the app. Before shipping generative features that require in-app reporting, set REPORT_URL in `src/services/reportAi.ts` to a monitored HTTPS service that accepts anonymous POST JSON with feature (photo or outfit) and reason (unsafe, misleading or other). Return success only after durable receipt. Apply rate limits, define retention and moderation procedures, update disclosures and verify delivery. Otherwise omit those features from the Play build. No live reporting service has been configured.
5. Rebuild after any change. Use `npm ci`, `npm run android:apk` and `npm run android:bundle`. Run the following from the root with Java 17, Python 3.10+ and Android Build Tools 36.0.0. The checker verifies a pinned bundletool download or uses BUNDLETOOL_JAR.

```sh
python scripts/verify-android-release.py android/app/build/outputs/apk/release/app-release-unsigned.apk android/app/build/outputs/bundle/release/app-release.aab
```

6. Follow [signing instructions](SECURITY.md) and [Play App Signing](https://developer.android.com/studio/publish/app-signing). To preserve updates between GitHub and Play, compare the **app signing** SHA-256 against `7B:E2:0A:E1:44:36:D4:0E:A8:D9:3A:A8:DB:8B:12:D0:57:85:C6:16:30:EE:BC:43:3D:1C:07:F3:4E:B6:7F:19`. The upload certificate may differ. If a separate upload key is registered, sign the unsigned AAB with that key instead of submitting the current local bundle. Never upload the raw keystore as a release asset.
7. For the first internal test, use **Play Console → Testing → Internal testing → Create new release**. Select the signed AAB and add the English notes. Check every warning and test the opt-in link using a tester account. Confirm that the Play installation can upgrade a GitHub installation, including wardrobe photos and encrypted settings. A new accepted bundle requires a higher code for each subsequent upload.
8. For future releases, CI checks both unsigned formats. The release workflow attaches the signed APK to GitHub and saves the signed bundle as a workflow artifact. It does not publish to Play. Confirm the new workflow on GitHub Actions before relying on it. Configure automated internal uploads only after verifying the Play application, signing identity, access scope and required reviews.
