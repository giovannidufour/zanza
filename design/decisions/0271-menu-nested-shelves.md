# 0271 — Mobile menu: the shelves as nested levels (temporary content, lasting pattern)

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("su mobile nell'hamburger menu… oltre al link shelves… un pulsante che mi permetta di navigare i generi in modo nestato, con anche in cima un pulsante view all per ogni livello")

**Context.** On a phone the shelves tree of [0269](0269-shelves-shop-preview.md) sits at the top of a long page. He wants to walk it from the menu, level by level.

**Rule.**
- The mobile menu keeps the link **Shelves** ([0270](0270-shelves-preview-header-tab.md)) and gets a row **Browse shelves** under it: the filters' `filter facet` row (label + chevron), a button.
- It opens a **level** in the same dialog: a `menu layer` with a back button before the title (`MenuLayer back`, as `filters layer` level=facet) and the close button. One level shows at a time.
- A level lists: **View all** first (a link to the page of that level: `/shelves/` for the first, `/shelves/<id>/` for a shelf), then its shelves. A shelf with sub-shelves is a facet row that opens its own level; one without is a menu item linking to its page. Every row shows the number of shop records.
- Back returns to the level it came from and focus lands on the row that opened it; opening a level moves focus to its title. Closing the menu resets it to the first layer. Following a link closes the menu (as before).
- The levels come from the view sent by the admin (`site.shelvesMenu`): no view = no row.

**Temporary / lasting.** The shelves content goes with 0269. `MenuLayer back` and the level mechanics in `scripts/site.js` stay: they are what a categories menu will use.

**Where.** `packages/ui/components.js` (`MenuLayer` props `back`, `backLabel`, `onBack`), `components.d.ts`; `apps/storefront/pages/shell.js` (`SiteMenu`), `pages/shelves.js` (`menuTree`), `build.js`, `scripts/site.js` (`initMenu`), `base.css`.
