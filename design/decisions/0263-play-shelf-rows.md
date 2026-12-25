# 0263 — Play: as many rows of shelves as he needs, and rows that move

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("dammi anche la possibilità di aggiungere un numero illimitato di righe di shelves, e anche la possibilità di riordinarli verticalmente") · Figma: page `Play`, frame `row tools` on "Play - desktop · shelves"; `note: play`. Replaces "three rows" of [0256](0256-play-which-shelf-board.md).

**Context.** Three rows were Gio's first guess ("al massimo su 2 o 3 righe"). With sub-shelves at any depth and several views, a board needs more, and the order of the rows is part of how he reads it.

**Rule.**
- The board, and the page of every shelf, has no limit of rows. There are always at least three, and always one empty row after the last one in use: adding a shelf there makes a new row, and a new empty one appears under it. Nothing to create or delete by hand.
- At the end of a row that has shelves, **Up** and **Down** move the whole row one place; it changes places with the row there (also with an empty one). The first row has no way up.
- The Row select in a shelf's Drawer lists every row. Dragging a shelf onto a row works on every row.

**Data.** No migration: a shelf's `row` is any whole number from 0; rows are not stored on their own.

**Where.** `packages/taxonomy/shelves.js` (`rows`, `moveRow`, `move`), `apps/admin/admin.js` (`PlayShelves`), `apps/admin/admin.css` (`.admin-shelves__rowtools`, `__updown`).
