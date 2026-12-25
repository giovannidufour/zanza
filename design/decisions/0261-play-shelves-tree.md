# 0261 — Play: the shelves as a tree

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("un'opzione che posso accendere e spegnere, che si chiama tipo tree… mi esplode le cose che ci sono dentro, un po' stile albero genealogico, partendo dall'alto che va verso il basso"; "deve essere proprio uno switch di vista, non un'altra pagina") · Figma: page `Play`, instance `layout` (`side switch`) in the row `views`; the tree itself is described in `note: play`. Extends [0258](0258-play-sub-shelves.md), [0260](0260-play-shelf-views.md).

**Context.** Sub-shelves are only visible one shelf at a time, on the shelf's page. Gio wants to see the whole arrangement at once.

**Rule.** Next to the View select, a `SideSwitch` **Default | Tree**. It changes how the same board is drawn, not the page and not the data.

- **Tree**: a shelf that has sub-shelves gets them hung under it, top to bottom: boxes with name, count and records, joined to the shelf by 1px lines (`border/divider/strong`). The shelf itself then shows only the records that are in no sub-shelf; its count stays the total.
- A shelf without sub-shelves looks the same in both layouts. Rows, order, the crate, drag of records onto shelves and of shelves on the rows work as in Default.
- In the tree a sub-shelf is not a place to drop: sub-shelves are filled on the shelf's page (Open). A record dragged from a sub-shelf to another shelf moves there.
- The choice is remembered on the device (localStorage), not in the view: it is a way of looking, not part of the arrangement.

**Where.** `apps/admin/admin.js` (`PlayShelves` → `tree`, `shelfBox`), `apps/admin/admin.css` (`.admin-shelves__node`, `__tree`, `__branch`).
