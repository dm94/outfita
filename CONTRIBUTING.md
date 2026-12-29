# Development guide

Follow the [setup instructions](README.md). Keep UI copy, accessibility labels, documentation and tests in English. Use synthetic photos and example credentials for bug reports. Include the platform, app version, steps, expected behavior and observed result.

Run these checks before submitting a change.

```sh
npm run typecheck
npm run typecheck:tests
npm run lint:check
npm run format:check
npm test -- --runInBand
npm run build:web
```

For changes affecting storage, exercise an older backup and a fresh installation. For platform changes, test the corresponding Android and web paths in the [acceptance checklist](docs/product/02-acceptance-criteria.md). Explain any checks you could not run.
