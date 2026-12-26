# 0284 — Which shelf: "Apply to listings"

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("nella pagina shelves vorrei un 'apply to listings' che aggiunga generi e tag selezionati nella view ai listings. I generi si sostituiscono, i tag si aggiungono se serve").

**Decision.**
- Which shelf, board of a view: button **Apply to listings** next to Edit views. It reads the shop genres and tags linked on the shelves of the view on show ([0282](0282-genre-families.md), Drawer → "Shop genres and tags") and puts them on the records placed on those shelves.
- What a shelf stands for: the genres and tags picked in its "Shop genres and tags"; when that is empty, the shop genre or tag **with the shelf's own name**, by its kind (0274: a genre shelf = a genre, a tag shelf = a tag, a container = nothing). A name the shop does not have yet is created on Apply and listed in the Dialog ("New in the shop: …") (`nameLinks`).
- A record gets the links of every shelf on its line, from the shelf it sits on up to the board. **Genres are replaced** by those genres, the deepest shelf first (= the record's first genre). **Tags are only added**, after the ones it has.
- Not touched: a record on no shelf; a record whose line gives no genre keeps its genres (it can still get tags). A genre or tag deleted since it was linked is skipped. Genres no record uses any more are not deleted.
- One press = a confirmation Dialog with the counts (records whose genres change, records that get tags), then the write. Nothing to change = a toast, no Dialog. It is a one-off action: later changes to shelves or links do nothing until it is pressed again.
- No migration: `release_genres` / `release_tags` written from the admin as on the Attributes checklists, then `sync_genres` and `mark_site_build`.

**Rule.** Shelves reach the shop's records only through this button; a shelf stands for its links, or for its own name and kind; the button applies them (genres replace, tags add).

**Where.** `packages/taxonomy/shelves.js` (`linkPlan`, `linkChanges`), `apps/admin/admin.js` (`PlayShelves`: `askApply`, `doApply`), `apps/admin/admin.css` (the views row wraps).

**Not yet.** No undo and no automatic backup before the write. The button is on the board only, not on a shelf's own page. With genre families a parent genre linked on an upper shelf is still written on the record next to the child. Figma: text note on page `Play`; button and Dialog reuse `button` and `dialog`.
