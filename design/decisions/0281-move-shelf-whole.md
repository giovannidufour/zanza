# 0281 — Which shelf: any shelf or sub-shelf moves into any other, whole

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("vorrei poter spostare shelves o subshelves all'interno di qualsiasi altro shelf o subshelf ma mantenendo l'identità di origine (nome shelf o subshelf che contiene abc)… attualmente quando sposto uno shelf mi sparpaglia tutti i dischi e non tiene più traccia dello shelf originale")

**Context.** The data could already do it ([0259](0259-move-shelf-into-shelf.md), [0262](0262-nested-shelves.md): `nest`), but only from the Edit drawer of a shelf of the page's own board, in one select that also held "Move its records to", which empties the shelf and removes it: that is the one he was using. Sub-shelves drawn on a page (rows in a shelf, branches of the tree) had no Edit and could not be dragged.

**Rule.**
- **Drag.** A shelf, a sub-shelf row or a tree branch dragged onto another shelf or sub-shelf goes **inside it, whole**: same name, same kind, its records and its own sub-shelves with it. On a sub-shelf (row or branch) anywhere on it; on a shelf of the board over its middle half, its two sides staying "the place before / after it on the row". The place it goes into lights up as for a record. Never into itself or what is under it; over the one it is already in, nothing happens. A sub-shelf dropped on a row of the board comes out and becomes a shelf there. Toast with Undo, as before.
- **Edit everywhere.** Every sub-shelf row and tree branch has "Edit" (the same Drawer; Row / Move left / Move right only for the shelves of the page's own board).
- **Two controls in the Drawer.** "Move into" (stays as it is, inside the one chosen; first option "The board") and, apart, "Merge into" (its records go there and it is removed), each with its line of text and its own button.
- Mouse and pen drag only, as the rest of the board; touch and keyboard use Edit → Move into.

**Claude's choices, to confirm.** Middle half vs sides of a shelf; the words "Merge into" / "Merge"; a small Edit button on every sub-shelf row (rows wrap on narrow shelves); no auto-scroll while dragging (as 0263).

**Where.** `apps/admin/admin.js` (PlayShelves: `landing`, `moveShelf` spot, `editButton`, the Drawer), `admin.css`. Data shape unchanged (`packages/taxonomy/shelves.js` untouched).
