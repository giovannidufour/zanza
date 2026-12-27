# 0317 — Home: grid | list toggle on mobile too; shelf head actions wrap under the title

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("noto che su mobile non c'è la list grid view", "parlo della home", then "vai", "poi merge") · **Amends.** [0126](0126-home-view-toggle-in-shelf-head.md) ("Mobile is unchanged: no list view, no toggle") · **Follows.** [0313](0313-plp-view-toggle.md) (every PLP has the toggle on mobile)

**Decision.**
- The home's shelf heads keep the ViewToggle on mobile as on desktop (Play all · List view / Grid view · See all). List = the product cards, as the PLP list on mobile; grid = one tile per row, as before. Same choice in the browser (`hm-home-view`).
- On a phone the three actions don't fit next to the title (≈ 350 px of buttons in a 359 px column), so on mobile the head row wraps: the title on its line, the actions under it (gap 8, the head's gap). Claude's choice, to confirm with Gio; the alternative is the small size of the three buttons, which still doesn't fit with a longer title.
- Figma: `section head` → `row` wraps (space between, `title group` hugs, row gap 8), so it wraps only where it doesn't fit (the mobile shelves); `home shelf` device=mobile, view=grid has `view toggle` on; new variant `home shelf` device=mobile, view=list (product card device=mobile, gap 8).

**Rule.** A list that offers grid | list on one device offers it on every device; actions that don't fit beside a title wrap under it rather than being dropped.
**Where.** `apps/storefront/home.css` (mobile block), `apps/storefront/pages/home.js` (comment only).
