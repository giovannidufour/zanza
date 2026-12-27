# 0302 — Home genre links: picked as a sortable list in admin, 44 high in the shop

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("come faccio a ordinare questi?" on the chips of admin → Collections → Genres and tags on the home; "basta che me li mostri come lista, come i curated groups che stanno sopra"; "vorrei anche che in home questi chips fossero più grandi, come ti ho chiesto di fare su mobile") · **Changes.** [0266](0266-home-links-picked.md) (the chips field and its Save button)

**Decision.**
- Admin → Collections → "Genres and tags on the home" is a list like the collections above it: drag handle (pointer and arrow keys, `useDragOrder` + `DragHandle`), Name, Kind (Genre / Tag), Remove. On phones the rows are `ListingRow`s with the same handle. Under the list one field "Add a genre or a tag" adds a row at the end.
- Every change (order, add, remove) saves at once, as the order of the collections does. The Save button is gone. The stored value is unchanged (`site_texts` `home.links`), no migration.
- In the shop the links of `GenreLinks` are 44 high with `medium-small` at the sides, on desktop and mobile: the size of the shelves row of [0279](0279-shelves-row-all-chip-size.md).

**Rule.** A list whose order matters is a list with a drag handle, not chips in a field. The home's genre and tag links are 44 high.

**Open (design/open.md).** The 44 size is CSS on `GenreLinks` (and page CSS in the shelves row), not a size of `Tag`: `tag item` in Figma has no such variant. No undo after Remove.
