# 0319 — Home: the mix on top of the side column, the illustration pinned under it

**Date.** 2026-12-27 · **Status.** accepted (a try) · **Asked by.** Gio ("Ho cambiato idea … non voglio più il blocco promotion, ma voglio il player sopra all'immagine. Il player scorre, l'immagine resta sempre in posizione", "fai e poi merge") · **Replaces.** [0316](0316-home-promotion-block.md)

**Decision.** Home side column (desktop), Figma side 2825:12692: the SoundCloud player first, scrolling with the page; under it the decorative illustration, pinned in the window where it sits at the top of the page (0315); the docked newsletter (0318) unchanged. The Promotion block, its flyer (`public/home-promo.jpg`) and `site.json` → `homePromo` are removed; Figma component `home promotion` deleted.

**Rule.** In the home side column only the illustration stays put; the player scrolls over it.

**Where.** `apps/storefront/pages/home.js`, `apps/storefront/home.css`, `apps/storefront/site.json`.
