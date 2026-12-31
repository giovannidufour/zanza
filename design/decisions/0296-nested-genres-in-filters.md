# 0296 — PLP filters: the genres inside a genre are indented under it

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio (Figma `filters` 2052:15954: "in modo tale che siano visivamente indentati anche i checkbox"; then, on the shop: "ma questi non sono ancora indentati").

**Decision.**
- In the Genre block of the PLP filters (column and mobile layer) a genre inside another ([0282](0282-genre-families.md)) is listed right under it, in `filter children` (Figma 2814:445; code `FilterChildren`): indent `medium-small` + `small` (24), options gap `small`, any depth.
- Each level keeps the order by count. A genre whose parent has no record on the page stays on the first level.
- Ticking works as before: every row is its own filter; a parent already counts the records of the genres inside it (`genres_all`).
- Data: `release.genre_parents` (name → name of the genre it is inside) next to `genres_all`, from `data/products.js`.

**Rule.** The filter shows the genre tree, not a flat list; the tree comes from the genre families.

**Open (design/open.md).** Mixed state of a parent when only a child is ticked; the mobile `filters layer` is not drawn with children in Figma; long names at depth 2 in the 169 column.

**Update 2026-12-31 ([0363](0363-genre-tags-open-the-filter.md)).** Ticking a genre ticks the genres inside it; unticking one of them unticks the genres above it. The URL keeps only the top ticked genre.
