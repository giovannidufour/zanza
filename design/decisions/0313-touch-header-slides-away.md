# 0313 — Touch screens: the header slides away animated instead of following the page 1:1

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("adesso l'header su mobile quando scrollo in basso e si nasconde è scattoso, sto usando Mobile Chrome su iPhone") · **Changes.** [0010](0010-sticky-header-is-site-behaviour.md) (scroll-down part, touch only)

**Decision.** On touch screens (`(hover: none) and (pointer: coarse)`) scrolling down no longer moves the header 1:1 with the page from script: after 4 px of downward scroll, once the page is past the header height, it slides away with the same transition as the reveal (200 ms ease-out, still the motion placeholder). iOS scrolls on the compositor and delivers scroll events late, so a script-driven 1:1 header lags a frame behind the page and judders. Mouse and trackpad keep the 1:1 follow. Sticky parts placed under the header (`--site-header-visible`: PLP filters, PDP stack, home illustration, toasts) follow the slide with their `top` transition. The scroll handler also stops reading the header height (no forced layout per event) and writes `--site-header-visible` only when it changes.

**Rule.** On touch, never drive a sticky element's position frame by frame from a scroll handler: toggle a state and let a CSS transition move it.

**Where.** `apps/storefront/scripts/site.js` → initHeader, `apps/storefront/home.css`.
