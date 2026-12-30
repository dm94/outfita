# Android distribution

Outfita uses the signed APK from [GitHub Releases](https://github.com/dm94/outfita/releases/latest) for direct downloads, Obtainium and submission to Uptodown. Publish the same signed file on each channel to preserve updates.

## GitHub Pages

- [x] Publish the [landing page](https://dm94.github.io/outfita/), [privacy policy](https://dm94.github.io/outfita/privacy/) and [Obtainium guide](https://dm94.github.io/outfita/obtainium/) from main, /docs.
- [x] Check internal links, mobile layout, screenshots and HTTPS responses.
- [x] Set the GitHub project homepage to the verified address.

## Obtainium

- [x] Add a one-tap import, manual GitHub URL and QR code.
- [x] Validate the QR destination, package ID and release asset. On an isolated Android device, Obtainium 1.7.6 imported the GitHub source and identified the installed Outfita v1.9 as current. A future upgrade through Obtainium remains to be tested.

## Uptodown

- [x] Verify the signed APK and prepare the English listing, screenshots and icon.
- [x] Sign into the [developer console](https://www.uptodown.dev/) and create the draft for `com.outfita`.
- [x] Import the v1.9 APK from GitHub Releases and match its SHA-256, version code and architectures against the release.
- [x] Upload seven English screenshots and the 1024 × 500 feature image. Save the English description and release notes.
- [ ] Save the publisher information and submit the app for review. Uptodown requires an age rating even when the form initially displays “None”.
- [ ] Verify the approved listing and install its APK over a previous release on a test device. Add a public link only after approval.

## Verification and maintenance

1. Run `python scripts/check-distribution.py` before pushing. The CI job checks local resources and the exact import configuration. Run `node scripts/build-privacy.js --check` after policy changes.
2. After Pages deploys, run `python scripts/check-distribution.py --live`. Verify HTTPS for all three pages, the signed APK link, static assets and external links.
3. Keep the public Android asset named `app-release.apk`. Use a higher version code and the same signing certificate for each release. Confirm that GitHub marks it as the latest stable release.
4. The [Obtainium deep link](https://wiki.obtainium.imranr.dev/deep_links/) embeds the package ID, project URL, name and author. The QR encodes the HTTPS guide so that it works with a normal camera even before Obtainium is installed. Regenerate it only if the page address changes.
5. On each release, verify APK integrity against the GitHub asset digest. Check the certificate with `apksigner verify --print-certs app-release.apk`. Update Uptodown using the same developer account and package. Review [Uptodown's submission guide](https://support.uptodown.com/hc/en-us/articles/360053260491-How-to-publish-an-app-on-Uptodown) for current requirements.

## Uptodown submission for v1.9

Use the [signed release APK](https://github.com/dm94/outfita/releases/download/v1.9/app-release.apk), not an AAB, debug build or ZIP. The digest below applies to this exact published asset.

| Field         | Entry                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------- |
| App           | Outfita                                                                                   |
| Platform      | Android 7.0+ (minimum API 24, no maximum)                                                 |
| Package       | com.outfita                                                                               |
| Version       | 1.9 (4), final                                                                            |
| Architectures | arm64-v8a and x86_64                                                                      |
| Developer     | Deeme                                                                                     |
| Category      | Lifestyle / Design and Fashion                                                            |
| Availability  | Worldwide                                                                                 |
| Language      | English                                                                                   |
| Pricing       | Free, no ads, subscription or in-app purchases. Optional providers may charge separately. |
| License       | No open-source license assigned. Leave the default proprietary classification.            |
| Website       | https://dm94.github.io/outfita/                                                           |
| Privacy       | https://dm94.github.io/outfita/privacy/                                                   |
| Support       | support@deeme.dev                                                                         |
| SHA-256       | `d4f25c588bf1b67a44634fb222e7bcf41ef4afd9258dec4fac93787383152168`                        |

Confirm the public author, nationality, age rating and country availability with the publisher. Use the [512 px icon](docs/play/icon.png), [feature graphic](docs/play/feature.png) and [English screenshots](docs/play/screenshots). Leave any optional video field empty.

### Short description

Plan outfits, organize your wardrobe and track what you wear.

### Full description

Outfita helps you decide what to wear using clothes you already own. Choose a photo from your phone, add a color and category, then combine items into outfits. Mark favorite combinations, plan a week and keep clothes in the laundry out of your suggestions.

Record what you wear to see the pieces you reach for most. Add purchase prices to compare cost per wear. Your wardrobe stays on your device, works offline and needs no Outfita account. Export a JSON backup with photos to move it to another phone.

Weather and AI features are optional. Enter coordinates to get a forecast from Open-Meteo. If you connect a compatible AI provider with your own API key, you can review each request before sending a photo or asking for outfit ideas. Your provider may charge for use.

### Changes in 1.9

Outfita now targets Android 16, supports 16 KB memory pages, and uses the system photo picker. Saved API keys are protected by Android Keystore. Review AI requests before sending them, read the privacy policy offline and delete local data in Settings.
