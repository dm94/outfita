# Security and privacy

For support and privacy requests, email [support@deeme.dev](mailto:support@deeme.dev).

Keep photos, backup files, API keys and signing credentials out of issues and pull requests. Report vulnerabilities privately through GitHub's **Report a vulnerability** option if available. Otherwise, ask the maintainer for a private channel without disclosing the vulnerability.

## Data handling

Wardrobe data is local to the app or browser profile. Clearing storage or uninstalling can erase it. JSON exports can contain embedded photos and are unencrypted. Store them privately.

Weather requests send coordinates to Open-Meteo. AI features send wardrobe details or the selected photo to the configured endpoint. Use a trusted HTTPS endpoint. Version 1.9 protects saved API keys with Android Keystore and keeps browser keys in page memory. A failed migration can leave the legacy key in storage until you remove it or retry successfully. Use a restricted key and remove it on shared devices.

## Android distribution

Builds through v1.7 used a debug keystore from the previous repository. Treat that key as public. Never use it to authenticate a distribution build. Export your wardrobe before uninstalling an older build. Android requires a fresh installation when the signing certificate changes.

CI produces an unsigned APK and Android App Bundle. For distribution, maintainers must back up a dedicated signing key securely and set these GitHub Actions secrets.

| Secret                    | Value                        |
| ------------------------- | ---------------------------- |
| ANDROID_KEYSTORE_BASE64   | Base64-encoded keystore file |
| ANDROID_KEY_ALIAS         | Signing entry alias          |
| ANDROID_KEYSTORE_PASSWORD | Keystore password            |
| ANDROID_KEY_PASSWORD      | Entry password               |

Publish only reviewed tags. The release workflow verifies the APK and AAB, signs both with the distribution key, publishes the APK and retains the Play bundle as a workflow artifact for seven days. Public repository artifacts are downloadable. Do not include secrets in either binary. Before registering a separate Play upload key, adapt the bundle signing step and keep APK signing unchanged. Manual runs require an existing release tag with the unsigned build configuration. Existing APKs are never overwritten.
