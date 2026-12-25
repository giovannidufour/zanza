# 0259 — Play: a whole shelf moves into another

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("come faccio a spostare un shelf intero all'interno di un altro shelf… con la possibilità di rendere lo shelf un subshelf di un altro shelf, oppure di portare tutti i dischi dentro uno shelf, dentro un altro subshelf") · Figma: the shelf Drawer is not drawn; described in `note: play`. Extends [0258](0258-play-sub-shelves.md).

**Context.** With sub-shelves, some of the shelves Gio made first turn out to be parts of another one (Swinged digi inside Digi Beat, Dem bow inside Old school dancehall). Moving their records one at a time is not a way to do it.

**Rule.** The Drawer of a shelf, and of a sub-shelf, has **Move into**: one select and a **Move** button. Two groups of options:

- **Make it a sub-shelf of** (a shelf): it keeps its name and its records, and sits in that shelf as a sub-shelf. One level only, so if it had sub-shelves of its own they are merged into it; the Drawer says so before he presses Move.
- **Move its records to** (a shelf, or a sub-shelf written "Shelf › Sub-shelf"): all its records go there and the emptied shelf is removed, with its sub-shelves.

Both end with a toast with Undo, which puts back the shelves and every record where it was. Nothing is asked twice: the line under the select says what will happen, and Undo is the way back.

**Data.** No migration. Same rows as 0258.

**Where.** `packages/taxonomy/shelves.js` (`targets`, `nest`, `pour`, `held`), `apps/admin/admin.js` (`PlayShelves` → `moveShelf`, `#shelf-into`).
