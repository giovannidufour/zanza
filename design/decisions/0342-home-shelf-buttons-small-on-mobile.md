# 0342 — Home: the shelf head buttons are small on mobile, as the PLP's

**Date.** 2026-12-28 · **Status.** accepted · **Asked by.** Gio ("solo su mobile i pulsanti della home devono essere uguali a quelli della PLP. Fallo e poi merge") · **Amends.** [0317](0317-home-view-toggle-on-mobile.md)

**Decision.**
- Below the breakpoint, Play all, List view / Grid view and See all in the home's shelf heads are small Buttons (32 high, label-extra-small, icon 14), the size of Filter, the view toggle and the sort on every PLP (0313). Desktop keeps medium.
- New Button prop `sizeMobile` (`data-size-mobile`; the label gets the matching `--mobile` type class): one markup, the size changes at the breakpoint. Small mobile buttons get the 44 px tap area as small ones do (0089).
- The three now fit on one row under the title, also at 320 px; the wrap rule of 0317 / PR #451 stays for longer labels.

**Rule.** Buttons that do the same job on two lists have the same size on the same device.
**Where.** `packages/ui/components.js` (Button, ViewToggle via Button), `components.css` (size block, touch targets), `components.d.ts`, `apps/storefront/pages/home.js` (Shelf). Figma: `section head` / `home shelf` device=mobile use small buttons.
