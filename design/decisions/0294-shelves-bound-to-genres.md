# 0294 — Which shelf: shelves are bound to their shop genres and tags

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("dopo aver generato i generi partendo dagli shelves, poi ho modificato il nome di quei generi o tag, ma questo non ha aggiornato i nomi degli shelves … penso che dovrebbero essere bindati … di conseguenza poi saranno mantenute le parentele tra gli elementi, giusto?").

**Decision.**
- **Tie by id, not by name.** A genre or tag shelf with no tie and exactly the name of a shop genre / tag (of its kind) is tied to it when Which shelf opens. After "Apply to listings" ([0284](0284-apply-shelves-to-listings.md)) every shelf keeps the id of the genre / tag it stood for, created ones too. The tie is the shelf's `links` (0282), visible in its Drawer.
- **Bound names.** A shelf tied to exactly one genre or tag carries its name. Renamed in Attributes → the shelf follows the next time Which shelf opens. Renamed in the shelf Drawer → the genre / tag is renamed too (`admin_save_entity`); a name another genre has is refused and nothing changes. A shelf with several ties, or none, keeps its own name.
- **Bound parents.** On Apply to listings the genre families ([0282](0282-genre-families.md)) follow the tree: a genre is inside the genre of the nearest shelf above it (containers, tags and shelves with several ties are stepped over), a genre shelf on the board is inside none. The Dialog says how many genres change. Genres that are on no shelf are not touched.
- Names sync by themselves; parents and the genres on the records are written only by Apply to listings (the button is the "publish" step; removing it is an open question to Gio).

**Rule.** A shelf and its genre are one thing with one name; the tree is the source of the genre families, published with Apply to listings.

**Where.** `packages/taxonomy/shelves.js` (`genreParents`), `apps/admin/admin.js` (`PlayShelves`: the binding effect, `rename`, `askApply`, `doApply`).

**Not yet.** A tie made by hand to a differently named genre renames the shelf (expected, but silent). The shop's temporary /shelves/ pages show the new shelf name only after Which shelf was opened once. Views other than the one on show are bound when they are opened. Figma: text note on page `Play`; filter column with indented children: `filter children` 2814:445 on page `filters` (example in `filters`, desktop only; code not changed).
