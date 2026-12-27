# Pagination

The page bar under a PLP list: Previous, the page numbers with a gap "…", Next. Figma: page `pagination` → `pagination` (device desktop | mobile × position first | middle | last) and the building blocks `_pagination page`, `_pagination gap`. Decisions [0179](../../../../design/decisions/0179-plp-pagination.md), [0293](../../../../design/decisions/0293-pagination-page-building-block.md).

- A page number is its own round link (`_pagination page`, `.hm-pagination__page`), not a `Button`: min width 38, dashed border on hover, solid when pressed or current. The current page has `aria-current="page"` ([0045](../../../../design/decisions/0045-button-active-is-the-current-page.md)). Previous / Next are secondary `Button`s.
- Which numbers show is decided by `packages/pagination/pagination.js` (first, last, current ± 1 on desktop, current only on mobile; a gap stands for 2+ pages; 7 / 5 slots). The same file runs in the browser (`scripts/site.js`).
- Previous / Next only when there is a page to go to: never disabled (disabled = sold out, struck label).
- The nav fills its column, every item hugs, the space between items is auto. Mobile: arrows without label, 38 × 38 (`aria-label` "Previous page" / "Next page").

## API

<!-- api: PaginationProps -->
<!-- generated from components.d.ts by build-docs.js: edit the .d.ts, not this table -->
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` * | `PaginationItem[]` |  | The items to show, from packages/pagination `items(current, total)`. |
| `href` | `(page: number) => string` |  | The link of page n. @default n => "?page=" + n |
| `aria-label` | `string` | `Pages` | Accessible name of the nav. |

`*` required.
<!-- /api -->
