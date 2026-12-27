# 0293 — Pagination: page numbers are their own round building block; the bar fills its column, items hug, space between auto

`2026-12-27` · accepted (Gio: "vorrei che gli elementi fossero hug … che non usassero il button component per i numeri della pagina, ma un building block ad hoc"; made the block round himself in Figma; "lo stato di hover tratteggiato come i buttons"; "lo vorrei in fill … e che lo spazio tra gli elementi fosse auto"; "sistema figma, poi costruiscilo e poi merge") · Figma: page `pagination` → `_pagination page` (2810:67657, state default | hover | pressed | current), `pagination` (2536:3462), note 2536:3463; page `PLP` → instance 2808:18918

**Context.** 0179 drew the page numbers with secondary Buttons and made the desktop bar fluid (numbers and gaps shared the width), so a number stretched to ~65–86 px.
**Decision.**
- A page number is the building block `_pagination page` (internal, 0008): a link, round (radius 1000), 1px inside border counted in the size (0014), padding `small`, label medium, text/strong, min width 38 so one or two digits are a circle (three digits become a pill). Colours: action/secondary/* like the secondary Button. Hover = dashed border like the Button hover (Figma [4,4]; in code the browser's `dashed`, because the Button's gradient dashes can't follow a round border); pressed and current = solid. Current = `aria-current="page"` (0045), never disabled.
- Previous / Next stay secondary Buttons (hug; on mobile icon only, 38 × 38).
- Every item hugs; the bar fills its column (instances FILL) and the space between items is auto (space between, `small` as the minimum). Replaces "desktop fluid" of 0179.
**Rule.** Page numbers use `_pagination page` / `.hm-pagination__page`, never Button; the pagination fills its column with hug items and auto spacing.
**Where.** `packages/ui/components.js` + `.css` + `.d.ts` (`Pagination`), `packages/ui/docs/Pagination/README.md`, `apps/storefront/scripts/site.js` (`renderPagination` label selector).
