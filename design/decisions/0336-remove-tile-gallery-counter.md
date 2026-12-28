# 0336 — Gallery counter removed

`2026-12-28` · accepted (Gio, on `gallery counter` in `product tile`: "mi sembra obsoleto, avevamo deciso di non metterlo live") · amends 0120, 0121 · Figma: page `product card` → `gallery counter` (2390:3028) deleted, `product tile` boolean `counter` and its instances removed

**Context.** 0121 turned the "1/3" counter off on the home tiles (the next photo peeks in), but the component, its boolean and the swipe script stayed.
**Decision.** Gone everywhere: Figma component + boolean, DS `GalleryCounter` and `ProductTile` `counter`, its CSS, the scroll script in `scripts/site.js`, `counter: false` in `pages/home.js`.
**Rule.** Swipe galleries show where you are with the peek of the next photo, not with a counter.
**Where.** `packages/ui` (components.js, .css, .d.ts, docs/Home), `apps/storefront/scripts/site.js`, `apps/storefront/pages/home.js`.
