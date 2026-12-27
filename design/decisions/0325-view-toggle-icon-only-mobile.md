# 0325 — ViewToggle: icon only on mobile

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("su mobile i pulsanti list view e grid view possono essere anche pulsanti icon only senza label") · **Amends.** [0313](0313-plp-view-toggle.md), [0317](0317-home-view-toggle-on-mobile.md)

**Decision.**
- Below the breakpoint the grid | list button shows only its icon, everywhere it appears (PLP header, home shelf heads, shelves pages): 32 × 32 small on the PLP, 38 × 38 medium on the home. Desktop keeps "List view" / "Grid view".
- The button always carries `aria-label` = the same words, so screen readers still hear "List view" / "Grid view" when the label is hidden.
- On the home the shelf head fits on one row again on a phone (title · Play all · toggle · See all); the wrap of 0317 stays only as a fallback for long titles.
- Figma: `view toggle` got `device` = desktop | mobile (mobile = label container hidden); the mobile instances (`PLP header` device=mobile, `home shelf` device=mobile grid and list) use device=mobile.

**Rule.** On mobile a view switch is an icon button with an accessible name, never a labelled button.

**Where.** `packages/ui/components.js` (ViewToggle), `packages/ui/components.css`, `apps/storefront/home.css` (comment).
