# 0260 — Play: several views of the shelves

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("vorrei che mi permettessi di creare più viste shelves… io ho un'organizzazione 1 e poi posso testare un'organizzazione 2, con la possibilità di duplicare le viste shelf") · Figma: page `Play`, row `views` on "Play - desktop · shelves"; the Drawer is described in `note: play`. Extends [0256](0256-play-which-shelf-board.md), [0258](0258-play-sub-shelves.md).

**Context.** The shelves are how Gio looks for the final Genre labels. He wants to try a second way of arranging the same records without losing the first.

**Rule.** Which shelf has **views**. A view is one arrangement of all the records: its own shelves, sub-shelves and places. Under the title a select **View** changes the view on show; **Edit views** opens a Drawer: rename the view on show, **Duplicate this view** (a copy with the same shelves and records, shown at once), **New empty view**, **Delete this view** (toast with Undo).

- Views do not touch each other: a record moved in one stays where it was in the others.
- The first view cannot be deleted: it is the arrangement that existed before views and the one the Play games page counts.
- The view on show is saved, so it is the same on the phone and on the desktop.
- With more than one view, the line on top names it ("Which shelf · View 2 · 40 of 127 records on a shelf").

**Data.** No migration. `play_answers` quiz_def / `shelf_views` = `{ n, current, list: [{ id, name }] }`. The first view (`v1`) stays where it was (row `shelves` + rows of game `shelf`); any other view is one row, quiz_def / `shelves:<view id>` = `{ n, list, placed: { <record id>: { shelf, sub? } } }`.

**Where.** `packages/taxonomy/shelves.js` (`views`, `viewRow`, `addView`, `renameView`, `showView`, `removeView`, `copyPlaced`), `apps/admin/admin.js` (`PlayShelves` → `persist`, `showView`, `addView`, `removeView`), `apps/admin/admin.css` (`.admin-shelves__views`).
