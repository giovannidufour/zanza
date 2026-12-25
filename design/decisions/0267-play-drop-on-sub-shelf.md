# 0267 — Play: a record drops straight onto a sub-shelf

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("voglio poter draggare un disco anche direttamente in un sottoshelf, non solo negli shelf principali") · Figma: page `Play`, `shelf` → frame `subs` (boolean `subs`) with rows of the new set `shelf sub` (state default | drop target); `note: play`. Closes "no drop on a sub-shelf in the tree" of [0261](0261-play-shelves-tree.md).

**Context.** A record could be dragged only onto the shelves drawn on the page. To put it in a sub-shelf he had to open the shelf first, or use the record's Drawer. On the default board the sub-shelves were not drawn at all (only their count).

**Rule.**
- Every sub-shelf that is drawn takes a record, at any depth: from the crate, from a shelf, from another sub-shelf.
- **Default board.** A shelf that has sub-shelves lists them under its records: one row each, name and count, a deeper one named by its path ("Slow › Very slow"). A row lights up (surface/hover) under a dragged record, like a shelf. The box still shows every record under the shelf.
- **Tree.** Every branch takes a record. A drop on the shelf's own box takes the record out of its sub-shelves, since in the tree a box holds only its own records.
- On the default board a drop on the box of the shelf the record is already under changes nothing: the box stands for everything in it.
- The same on the page of a shelf. Dragging a shelf is unchanged: the rows of sub-shelves are not places for a shelf.
- Touch has no drag (0256): the record's Drawer on the shelf's page stays the way there.

**Data.** No change: the record's row is `{shelf, sub}` as in 0262 (`SH.at`).

**Where.** `apps/admin/admin.js` (`PlayShelves`: `landing`, `put`, `already`, `shelfBox`), `apps/admin/admin.css` (`.admin-shelves__subs`, `__sub`).
