# 0256 — Play: Which shelf is a board of shelves Gio makes himself

**Date.** 2026-12-24 · **Status.** accepted · **Asked by.** Gio ("in alto dei box dove posso droppare determinati dischi. Ogni box rappresenta uno shelf… posso creare, eliminare e riorganizzare… al massimo su 2 o 3 righe… in basso in modo random una serie di dischi, 6-7, sempre con la possibilità di fare play… questo perché è quello che faccio nella vita reale") · Figma: BACKEND → `Play` (`shelf`, `crate card`, screen "Play - desktop · shelves"). Replaces the Which shelf round of [0240](0240-admin-play.md).

**Context.** Which shelf asked one record at a time to pick a style from a list Claude proposed. Gio files records at home on shelves that follow his own order, and wants to do the same here: the shelves are his, not a list.

**Rule.** Which shelf is one page. On top the board: three rows; a shelf is a box with the name Gio gives it, its count and its records as 40px label photos. He adds a shelf at the end of a row, renames it, moves it (inside a row or to another row) and deletes it; a deleted shelf gives its records back and the toast offers Undo. At the bottom the crate: seven records at random from those on no shelf, each a small card with the label photo, the name and its first clip; a card put on a shelf is replaced by another, Shuffle draws seven new ones. A record is dragged onto a shelf, from shelf to shelf, or back onto the crate. A record is on one shelf at a time, like the real thing. Every change is saved at once; nothing changes the shop.

**Without a mouse.** Dragging is for mouse and pen. Every drag has another way: a record opens a Drawer (photos, clips, Discogs, a `Shelf` select with "Not on a shelf"); a shelf's `Edit` opens a Drawer (Name, Row, Move left / Move right, its records, Delete shelf). On a phone that is the way to file; the crate is not fixed there.

**Data.** No migration. The shelves: one `play_answers` row, game `quiz_def`, subject `shelves`: `{ n, list: [{ id, name, row }] }` (row 0 to 2, order in the list). A record: a row of game `shelf`, `{ shelf: <id> }`. The old answers `{ style }` count as not placed; they were copied to a `quiz_def` row `backup-2026-12-24-shelf-reset` and deleted, on Gio's request to start from zero.

**Where.** `packages/taxonomy/shelves.js` (+ tests), `apps/admin/admin.js` (`PlayShelves`), `apps/admin/admin.css` (`.admin-shelves`).
