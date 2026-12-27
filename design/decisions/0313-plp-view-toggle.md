# 0313 — Every PLP: grid | list toggle left of the sort; small selects tappable on touch

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("Vorrei il bottoncino del list view o grid view anche in tutte le PLP a sinistra del select sort by, sia su desktop che su mobile", "la select su mobile non funziona, non riesco a tapparla") · **Extends.** [0126](0126-home-view-toggle-in-shelf-head.md), [0038](0038-mobile-filters-layer.md)

**Decision.**
- Every PLP (/sale/, /trade/, /bargain-crate/, collections, search, wantlist) has the home's ViewToggle (size small) right before the sort: desktop at the top of the filter column (`plp-filters__tools`, gap 4), mobile in `PLP header` (new `view` slot, grouped with the sort at the end, gap 4).
- List = the product cards, as before (default). Grid = the home's tiles: 3 per row in the 9 list columns on desktop, one per row on mobile (as the home on mobile). Every record carries both, so filters, sort, pagination and search keep working on the same items.
- The choice is remembered in the browser (`hm-plp-view`), apart from the home (which starts in grid).
- Bug: on a coarse pointer the 44 px tap area of small Buttons (0089, `::after`) lay above the invisible native select of SelectButton and swallowed the tap (sort on iOS). The select itself now takes the tap area.

**Rule.** A PLP offers grid | list next to its sort on every device; an invisible tap area never sits above a native control.

**Where.** `apps/storefront/pages/plp.js`, `apps/storefront/plp.css`, `apps/storefront/scripts/site.js` (initPlpView), `packages/ui` PlpHeader `view`, components.css (touch targets).
