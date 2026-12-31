# 0367 — Pop-ups: 40 inside on desktop

**Date.** 2026-12-31 · **Status.** accepted · **Asked by.** Gio ("In tutti i pop-up desktop fammi il padding molto più abbondante")

**Decision.** Every pop-up (`.hm-dialog`: Figma `dialog`, `newsletter dialog`, `cookie banner` layout=dialog; admin dialogs too) has padding 40 on desktop, up from 16 (medium-small). Width stays 400. Phones keep 16. No spacing token for 40 yet: the value is unbound in Figma and written in components.css.

**Rule.** A pop-up on desktop has 40 inside; on phones 16.

**Where.** `packages/ui/components.css` (.hm-dialog).
