# 0316 — Home: the Promotion block in the side column

**Date.** 2026-12-27 · **Status.** replaced by [0319](0319-home-mix-over-pinned-illustration.md) · **Asked by.** Gio ("ho anche aggiunto questo" (Figma side, `Frame 1`), "per ora fallo statico, ma in futuro vorrò controllare i contenuti", "e tutto il blocco deve scrollare con la pagina")

**Decision.** On desktop the home side column has, under the pinned illustration (0315), a "Promotion" block: `SectionHead` (title, divider, no actions), the SoundCloud mix (0305), then a flyer image (first one: Merger with Kebra Ethiopia, Carl Luis, Giouann at OHM Berlin). Vertical, gap 8 (small). The block is in the page flow and scrolls with it, over the pinned illustration (it has the page surface, so the illustration doesn't show through its gaps). Content is static in `apps/storefront/site.json` → `homePromo` (title, image, size, alt); the image is `public/home-promo.jpg` (Figma source, 800 px wide). Figma: component `home promotion` (2838:3687, Home page components) with an instance in Home - desktop.

**Rule.** The Promotion block is content Gio controls: its texts and image live in one place (site.json now, admin → Content later), never in the page code.

**Where.** `apps/storefront/pages/home.js` (`.home-promo`), `apps/storefront/home.css`, `apps/storefront/site.json`, `apps/storefront/public/home-promo.jpg`.

**Open (design/open.md).** Editing from the admin (site_texts, like `home.links`), the flyer of a past date stays until changed, the flyer is not a link.
