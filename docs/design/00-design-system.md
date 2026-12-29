# Design system

Use [theme tokens](../../src/ui/theme/tokens.ts) through useTheme. System mode follows the device. Light and dark overrides must remain legible across background, surface and selected states.

- Use Header for navigation and give icon actions meaningful accessibility labels.
- Use Card for related information and Chip for compact choices. Show selection with more than color alone.
- Use Button for actions. Keep the label specific and prevent repeated submissions while a save is pending.
- Use BottomSheet for short decisions. Offer a visible way to cancel replacement or deletion.

Keep text in English and allow wrapping on small screens. Preserve user-entered text in its original language. Review [screens](01-screens.md) with both themes and large text.
