# 0258 — Play: a shelf opens, and holds sub-shelves

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("vorrei che per ogni shelf ci fosse l'opzione di entrarci dentro come se fosse un dettaglio dello shelf e creare dei sottoshelf che funzionino alla stessa maniera, in cui posso organizzare i dischi di quello shelf in sottogruppetti") · Figma: page `Play`, set `shelf` (boolean `open`), screen "Play - desktop · a shelf". Extends [0256](0256-play-which-shelf-board.md).

**Context.** With every record on a shelf, some shelves are big and mixed (Digi Beat 19, 70s 18, Modern dancehall 17). Gio wants to sort a shelf further without leaving the way he works on the board.

**Rule.** A shelf has an **Open** button that goes to its own page: the same board one level down. On the three rows the sub-shelves he creates, names, reorders and deletes; at the bottom, in place of the crate, **all** the records of the shelf that are in no sub-shelf (one row that scrolls sideways, no Shuffle: the set is small and he needs to see it whole). Drag, the record Drawer and the shelf Drawer work as on the board.

- One level only: a sub-shelf does not open.
- A record is in at most one sub-shelf, always of the shelf it is on. Moving a record to another shelf, or back to the crate, takes it out of its sub-shelf.
- Deleting a sub-shelf leaves its records on the shelf. Deleting a shelf deletes its sub-shelves and sends its records back to the crate. Both have Undo.
- On the board a shelf with sub-shelves says so next to its count ("19 · 3 sub-shelves").

**Data.** No migration. The shelves row (`play_answers` quiz_def / `shelves`) keeps sub-shelves in the same list with `parent: <shelf id>`; a record's row is `{ shelf, sub? }`.

**Where.** `packages/taxonomy/shelves.js` (`children`, `subOf`, `inSub`, `looseIn`, `rows(store, parent)`, `add(…, parent)`), `apps/admin/admin.js` (`PlayShelves` with `parent`, route `#play/shelf/<id>`), `apps/admin/admin.css` (`.admin-shelves__cards--all`).
