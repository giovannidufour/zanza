# 0295 — Which shelf: one main view writes the shop's genres by itself

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("forse non dovrebbe esserci bisogno neanche di un pulsante?"; card choice "Automatico su una sola vista": one main view, every move there changes genres, families and records at once; the other views stay free trials).

**Decision.**
- **One view can be the main one.** Edit views → "Make this the main view" (stored as `main` in the `shelf_views` row; it goes when its view is deleted). The first time a Dialog says what will change now, with the same counts as Apply to listings ([0284](0284-apply-shelves-to-listings.md)); before the first write a copy of every genre, tag and their links to the records is saved (`play_answers`, `quiz_def` / `backup:genres-<time>`).
- **On the main view there is no button.** Every change (a record moved, a shelf created, renamed, moved, its kind or ties changed) is written `SYNC_WAIT_MS` (4 s) after the last one, with the rules of 0284 and [0294](0294-shelves-bound-to-genres.md): missing genres / tags created, genre families follow the tree, genres replaced on the records, tags only added. A toast says what was written. Opening the page also realigns: the main view is the source of the genres of the records on its shelves, so a genre changed on a listing comes back to the one of its shelf.
- **Every other view keeps "Apply to listings"** and writes nothing by itself. "Stop updating the shop from this view" goes back to no main view.
- A record taken off every shelf keeps the genres it had; a shelf deleted leaves its genre in the shop (Attributes deletes it).

**Rule.** The main view is the shop's genre tree: change it there, never press anything. Other views are trials.

**Not in Figma (told to Gio).** The line "Main view: …" under the views row, "(main)" in the View select, the block in the Views drawer: existing text styles and buttons, described in `note: play`.
