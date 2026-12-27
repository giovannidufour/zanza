# 0313 — Home: the side illustration never scrolls

**Date.** 2026-12-27 · **Status.** accepted (a try) · **Asked by.** Gio ("vorrei che non scrollasse mai, restasse proprio nella posizione originale") · **Replaces.** [0312](0312-home-illustration-sticky.md)

**Decision.** On desktop the decorative illustration of the home side column is fixed in the window at the place it has at the top of the page (measured by `scripts/site.js` → pinHomeBackdrop, again on resize); it does not follow the header either. Its slot keeps the square in the column. The SoundCloud player, the sticky compact newsletter and the footer pass over it.

**Rule.** The home illustration is a backdrop pinned to the window: it never moves with the scroll.

**Where.** `apps/storefront/pages/home.js` (`.home-mix__backdrop`), `apps/storefront/home.css`, `apps/storefront/scripts/site.js`.
