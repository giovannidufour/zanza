# 0322 — Home: "View all for sale" is a primary button

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("view all for sale in home vorrei che il pulsante fosse primary. merge") · **Changes.** [0167](0167-home-more-records-view-all.md) (button hierarchy, home only)

**Decision.** The full-width "View all for sale" under the last home shelf uses Button hierarchy=primary (was secondary). The PDP's "View all" (RelatedProducts, 0119) stays secondary. Figma: the four `view all` instances in `home shelf` (desktop / mobile × grid / list) set to hierarchy=primary.

**Rule.** On the home, "View all for sale" is the primary action of the page.

**Where.** `apps/storefront/pages/home.js` (`Shelf`).
