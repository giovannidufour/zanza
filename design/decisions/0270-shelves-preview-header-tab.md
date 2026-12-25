# 0270 — Shelves preview: site collections on top, a tab in the header (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary · **Asked by.** Gio ("mettimi anche in questa pagina visibili le collections in alto, e va bene che siano le collections generali del sito… vorrei che questa vista fosse parte dell'header a fianco a bargain crate")

**Context.** Extends [0269](0269-shelves-shop-preview.md) and replaces its line "Nothing in the shop links to these pages". To judge the shelves as categories he wants to reach them as a visitor would, and to see them together with the collection cards.

**Rule.**
- `/shelves/` and every `/shelves/<id>/` start with the site's collection cards, the same as the home (`HomeCollections`, the collections set to "Show on the home", decision 0174), above the active-filter row.
- While a view is sent from the admin (`site.shelvesPreview`), the header of every page has a fourth tab **Shelves** right of Bargain crate, active on the shelves pages, and the mobile menu has the same entry after Bargain crate. No view sent = no tab.
- Four tabs do not fit the desktop header below about 1100 (decision 0095 counted three). Until the tab goes, the search field gives the room: 280 where there is space, down to 88 at the mobile breakpoint. Shop only (`base.css`), not the DS component.

**Not drawn in Figma.** The `header` component and the shop screens keep three tabs: the tab is temporary. Recorded in `note: play`.

**To remove** with 0269: the tab and the menu entry in `pages/shell.js`, `site.shelvesPreview` in `build.js`, the search rule at the end of `base.css`.

**Where.** `apps/storefront/pages/shell.js`, `pages/shelves.js`, `build.js`, `base.css`, `home.css`.
