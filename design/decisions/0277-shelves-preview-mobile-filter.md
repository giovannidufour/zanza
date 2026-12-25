# 0277 — Shelves preview on mobile: the tree opens from "Filter" (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("quell'elemento non serve e possiamo toglierlo. Iniziamo togliendolo dal mobile. Al posto di quell'elemento su mobile vorrei un icon button per aprire i filtri… su mobile in cima abbiamo tutti i generi e i tag, mentre invece vorrei aprirli tramite un pulsantino filters"; "in futuro immagino la utilizzeremo così o in modo simile anche per le PLP normali… dovrà poter includere altri attributi, formato, anni")

**Context.** On mobile the whole tree of shelves (25 entries today) sat above the records, so the first record was more than a screen down. The title row of the open shelf repeats the chip above it.

**Rule.** Below the mobile breakpoint, on `/shelves/` and `/shelves/<id>/`:
- the tree is not on the page. A bar, the PLP's `PLP header`, has the same **Filter** button as the PLPs; it opens a full-screen native dialog (frame `menu layer`: title "Filter", close) with the same tree: same tags, indent and kind colours ([0276](0276-shelves-preview-tag-colour.md)), the open shelf marked and scrolled into view, "All" at the end. A shelf is a link: choosing one closes the layer and opens its page. Close returns focus to Filter.
- with one shelf open, its title row (name + count) is hidden: the chip names the shelf. **Play all** moves to the right of the bar, where the PLP has Sort.
- on the start page every shelf keeps its title row: there it is the only thing that says where a shelf starts.
- desktop is unchanged.

**For the real PLPs later.** The layer is the place for the other attributes (format, years…): then it becomes the `filters layer` (facet rows, Apply / Reset) with the tree as one of its blocks. Not built now: links navigate at once, there is nothing to apply.

**Claude's choices, to confirm.** A text button "Filter" instead of an icon button (the library has no filter icon; the PLPs already use this button). Title row kept on the start page. Tree entries are 28 high with 8 between them (WCAG 2.5.8 target size passes; no new sizes invented). No count of records on the Filter button.

**Where.** `apps/storefront/pages/shelves.js` (bar, layer), `home.css`, `scripts/site.js` → `initShelvesLayer`.

**To remove with 0269.** The bar, the dialog, `initShelvesLayer`, the CSS block.
