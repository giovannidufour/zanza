# 0308 — Compact newsletter on surface/support-1, without border

**Date.** 2026-12-27 · **Status.** try · **Asked by.** Gio (updated Figma `home newsletter compact`, "ho aggiornato alcune cose qui") · **Changes.** [0306](0306-home-side-illustration-compact-newsletter.md)

**Decision.** `home newsletter compact` desktop: the box is on surface/support-1 (the tags' green) with no border; padding 16, gap 8 as before; no space above or below the component (it was 16). The email field stays on surface/base (instance override, still to decide) and Subscribe stays primary, full width.

**Rule.** The home's compact newsletter is a filled support-1 box, not an outlined one.

**Where.** `packages/ui/components.css` (`.hm-home-newsletter[data-compact]`). Figma page Home → `home newsletter compact` / device=desktop.

**Open (design/open.md).** The device=mobile variant of the set is still the old outlined row (secondary Subscribe beside the field); the shop does not use it (mobile keeps the dashed box between the shelves).
