# Roadmap

## Before public distribution

- Review historical commit addresses and the legacy debug keystore before changing repository visibility.
- Configure a dedicated distribution key and verify the certificate on a test release.
- Increment the Android version code and version name for the next release. Test a clean installation and restore a v1 backup.

## Follow-up work

- Move Android API keys into secure storage and offer session-only credentials on the web.
- Review safe area insets and system bars before increasing the Android target SDK.
- Add browser and emulator coverage for the [core workflows](docs/design/02-flows.md).
- Test large photo libraries against browser storage quotas and improve recovery after a failed write.
