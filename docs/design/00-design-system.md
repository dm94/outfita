# Design system

Use [theme tokens](../../src/ui/theme/tokens.ts) through useTheme. System mode follows the device. Light and dark overrides must remain legible across background, surface and selected states. Users change the theme in **Settings → Appearance**.

- Use Header for navigation and give icon actions meaningful accessibility labels.
- Use Card for related information and Chip for compact choices. Show selection with more than color alone (chips show a check mark when selected). Color choices also show a swatch.
- Use Button for actions. Keep the label specific and prevent repeated submissions while a save is pending. Icons travel with their label on the same line.
- Use BottomSheet for short decisions. It pads its content and limits its width on large screens. Offer a visible way to cancel replacement or deletion.
- Home puts today's suggestions first, then the weekly plan, then the wardrobe as a two-column grid. The content column is capped at 720 px on wide screens.

Keep text in English and allow wrapping on small screens. Preserve user-entered text in its original language. Review [screens](01-screens.md) with both themes and large text.
