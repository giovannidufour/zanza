# 0262 — Play: sub-shelves at any depth

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("vorrei che shelf e sottoshelf siano nestabili all'infinito, potenzialmente, quindi una pagina di dettaglio anche per i sottoshelf") · Figma: page `Play`, `open` on for every `shelf` on "Play - desktop · a shelf"; `note: play`. Replaces "one level only" of [0258](0258-play-sub-shelves.md) and "its own sub-shelves are merged into it" of [0259](0259-play-move-a-whole-shelf.md). Extends [0261](0261-play-shelves-tree.md).

**Context.** One level of sub-shelves was Claude's limit, not Gio's. He sorts by splitting again what he has just split.

**Rule.** Every shelf opens, at any depth. The page of a sub-shelf is the page of a shelf: its sub-shelves on the three rows, and at the bottom the records that are in it and in none of them.

- A record is in one shelf, the deepest it was put in, and counts for every shelf above it.
- The title is the whole line ("Digi Beat › Slow › Very slow"); the back button goes one level up and carries the name of that shelf ("All shelves" from a shelf of the board).
- Dropping a record on a sub-shelf from the page above puts it in that sub-shelf itself, out of anything deeper.
- Deleting a shelf deletes everything under it; its records go to the shelf above (to the crate from the board). Undo.
- **Move into** ([0259](0259-play-move-a-whole-shelf.md)): a shelf can become a sub-shelf of any other shelf at any depth, never of itself or of one under it, and it now keeps its own sub-shelves. A sub-shelf can also go to "The board (a shelf of its own)". Pouring records is unchanged.
- **Tree** ([0261](0261-play-shelves-tree.md)) draws every level under the one above.

**Data.** No migration and no change to saved rows: a shelf's `parent` may now be any shelf; a record's row stays `{ shelf, sub? }` with `shelf` = the shelf on the board and `sub` = the shelf the record is in, at any depth.

**Where.** `packages/taxonomy/shelves.js` (`path`, `label`, `below`, `at`, `nodeOf`, `within`; `on`, `looseIn`, `remove`, `targets`, `nest`, `pour` at any depth), `apps/admin/admin.js` (`PlayShelves`), `apps/admin/admin.css` (`.admin-shelves__limb`).
