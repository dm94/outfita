# Outfita

A local-first wardrobe app for Android and the web. Plan outfits around the weather, track what you wear, and back up your clothes and photos.

- Add clothes from photos and organize them by category, color, warmth and tags.
- Build outfits, plan a week and record what you wore. Review wear counts and cost per wear.
- Use local suggestions or configure an optional AI service for photo analysis and outfit ideas.
- Export your wardrobe to JSON and restore it on another device.

## Install on Android

[Website](https://dm94.github.io/outfita/) · [Download the latest signed APK](https://github.com/dm94/outfita/releases/latest/download/app-release.apk) · [Add to Obtainium](https://dm94.github.io/outfita/obtainium/) · [Privacy policy](https://dm94.github.io/outfita/privacy/)

Scan this code with your phone camera to open the Obtainium guide. You can also add `https://github.com/dm94/outfita` directly in Obtainium.

<a href="https://dm94.github.io/outfita/obtainium/"><img src="docs/obtainium/qr.png" alt="Open the Obtainium installation guide" width="154"></a>

If upgrading from version 1.7 or earlier, export your wardrobe first. See [signing and data safety](SECURITY.md).

## Screenshots

Captured on an Android emulator with a sample wardrobe. Select any screenshot to view it at full resolution.

|                                                   Today's outfits                                                   |                                                    Garment details                                                    |                                                Outfit editor                                                 |
| :-----------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------: |
| [![Today's suggestions with a planned outfit and a favorite](docs/screenshots/home.png)](docs/screenshots/home.png) | [![Blue T-shirt with category and color options](docs/screenshots/garment.png)](docs/screenshots/garment.png) | [![Paseo outfit with three selected items](docs/screenshots/outfit.png)](docs/screenshots/outfit.png) |

<details>
<summary>Wardrobe, weekly planning, wear statistics and settings</summary>

<a href="docs/screenshots/wardrobe.png"><img src="docs/screenshots/wardrobe.png" alt="Three garments in a two-column wardrobe grid" width="280"></a>

|                                              Weekly calendar                                              |                                             Wear statistics                                             |                                                 Settings                                                  |
| :-------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------: |
| [![Seven-day outfit plan and wear history](docs/screenshots/calendar.png)](docs/screenshots/calendar.png) | [![Most and least worn items with wear counts](docs/screenshots/stats.png)](docs/screenshots/stats.png) | [![Temperature and unworn item thresholds](docs/screenshots/settings.png)](docs/screenshots/settings.png) |

</details>

## Run on the web

Use Node.js 22 and npm. From the repository root, run

```sh
npm ci
npm run web
```

Open [localhost:8081](http://localhost:8081). To build the web bundle, run `npm run build:web` and serve the `web/` directory over HTTP. Keep the same origin to access the same browser storage.

## Run on Android

Install JDK 17, Android SDK 36, Build Tools 36.0.0 and NDK 27.1.12297006. Set ANDROID_HOME and connect a 64-bit Android device or emulator (API 24 or later). After installing dependencies, run `npm run dev` and then `npm run android` in a second terminal.

| Command                     | Output under android/app/build/outputs/apk/         |
| --------------------------- | --------------------------------------------------- |
| `npm run android:apk:debug` | debug/app-debug.apk (requires Metro)                |
| `npm run android:apk`       | release/app-release-unsigned.apk (requires signing) |

See [signing and data safety](SECURITY.md) before installing a new build. Find Android builds on the [releases page](https://github.com/dm94/outfita/releases).

## Moving your wardrobe

In Settings, choose **Export data**. Keep the file somewhere private. On the destination, choose **Import JSON file** on the web or paste the JSON, then confirm **Replace**. Export the destination wardrobe first if you need to keep it.

Current builds read v1 and v2 backups. Import converts legacy category and color codes while preserving your names, tags and IDs. New exports use v2. Keep a v1 copy if you may return to an older version.

For an unsigned Android App Bundle, run `npm run android:bundle`. Gradle writes `android/app/build/outputs/bundle/release/app-release.aab`. See the [Play candidate checklist](GOOGLE_PLAY_1.9.md) before signing or distributing a build.

Read the [privacy policy](docs/privacy/index.html) or open **Settings → Privacy policy** in the app. Weather and AI are optional. Browser API keys last only until the page reloads.

For support or privacy questions, email [support@deeme.dev](mailto:support@deeme.dev).

## Project guides

- [Product scope](docs/product/00-PRD.md) and [roadmap](ROADMAP.md)
- [Architecture](docs/architecture/00-architecture.md) and [design system](docs/design/00-design-system.md)
- [Development and testing](CONTRIBUTING.md)

No license has been assigned to this project.
