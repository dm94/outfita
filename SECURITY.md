# Security and privacy

Keep photos, backup files, API keys and signing credentials out of issues and pull requests. Report vulnerabilities privately through GitHub's **Report a vulnerability** option if available. Otherwise, ask the maintainer for a private channel without disclosing the vulnerability.

## Data handling

Wardrobe data is local to the app or browser profile. Clearing storage or uninstalling can erase it. JSON exports can contain embedded photos and are unencrypted. Store them privately.

Weather requests send coordinates to Open-Meteo. AI features send wardrobe details or the selected photo to the configured endpoint. Use a trusted HTTPS endpoint. The app saves the API key in local storage without dedicated secret encryption. Use a restricted key and remove it on shared devices.

## Android distribution

Builds through v1.7 used a debug keystore from the previous repository. Treat that key as public. Never use it to authenticate a distribution build. Export your wardrobe before uninstalling an older build. Android requires a fresh installation when the signing certificate changes.

CI produces an unsigned release APK. For distribution, maintainers must back up a dedicated signing key securely and set these GitHub Actions secrets.

| Secret                    | Value                        |
| ------------------------- | ---------------------------- |
| ANDROID_KEYSTORE_BASE64   | Base64-encoded keystore file |
| ANDROID_KEY_ALIAS         | Signing entry alias          |
| ANDROID_KEYSTORE_PASSWORD | Keystore password            |
| ANDROID_KEY_PASSWORD      | Entry password               |

Publish only reviewed tags. The Release APK workflow checks out the selected tag, builds, signs and verifies the APK, then attaches it to the release. Manual runs require an existing release tag with the unsigned build configuration. Existing APKs are never overwritten.
