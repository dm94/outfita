# Architecture

Android registers the app through index.js. The browser uses web/entry.js and React Native Web. Metro selects platform-specific implementations for photo picking and backup export. Both entry points share TypeScript domain logic and React screens.

## Where changes belong

| Directory    | Responsibility                                             |
| ------------ | ---------------------------------------------------------- |
| src/app      | App composition and navigation                             |
| src/ui       | Screens, controls, visual tokens and platform interactions |
| src/domain   | Wardrobe types, validation, ranking and backup parsing     |
| src/data     | Storage keys, serialization, migrations and repositories   |
| src/services | Forecasts, image analysis and outfit suggestions           |

## Storage and compatibility

The garment repository keeps an index and separate metadata and photo rows. A metadata edit should not rewrite a large unchanged image. The reader also supports older storage layouts. Keep storage keys stable when renaming fields or changing display labels.

The JSON reader maps legacy category and color values before validation. Only enum fields are translated. Names, tags and IDs can contain the same words and must survive unchanged. Backup schema versions are independent of storage key versions.

Exports contain garments and outfits. Configure settings separately after moving devices. Validate the entire import before replacing the wardrobe. See the [backup tests](../../tests/unit/backup.test.ts) and [repository tests](../../tests/unit/perItemGarmentRepository.test.ts).
