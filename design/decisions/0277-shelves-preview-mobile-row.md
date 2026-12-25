# 0277 — Shelves preview on mobile: one level of genres in a row that scrolls sideways (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("quell'elemento non serve e possiamo toglierlo. Iniziamo togliendolo dal mobile… su mobile in cima abbiamo tutti i generi e i tag"; then, after a first version with a Filter button and a layer: "questa sarà l'equivalente dell'home page, quindi dovremo trovare il modo di farle un po' più visibili. I filters ce li abbiamo già per le PLP normali… Prova ad esempio una sezione con dei tag con i generi che si possono scrollare orizzontalmente")

**Context.** On mobile the whole tree of shelves (25 entries today) sat above the records, so the first record was more than a screen down. This page stands for the future home: the genres must be in sight, not behind a button (the PLPs keep their own filters layer). The title row of the open shelf repeats the chip above it.

**Rule.** Below the mobile breakpoint, on `/shelves/` and `/shelves/<id>/`:
- the tree is not on the page. In its place **one row of tags that scrolls sideways** (same tags, counts and kind colours as the tree, [0276](0276-shelves-preview-tag-colour.md)), bleeding into the page margins, no scrollbar. It shows one level: the start page the first level; an open shelf its sub-shelves; an open shelf without sub-shelves the shelves next to it, itself marked and scrolled into view.
- going back up is the chip of the open shelf (close = all shelves); the whole tree stays in the menu (Browse shelves, [0271](0271-menu-nested-shelves.md)).
- with one shelf open, its title (name + count) is hidden: the chip names the shelf. Play all stays, on the right.
- on the start page every shelf keeps its title row: there it is the only thing that says where a shelf starts.
- desktop is unchanged.

**Claude's choices, to confirm.** One level at a time instead of every shelf in one long row. Siblings for a shelf without sub-shelves. No step "one level up" in the row. Tags 28 high with 8 between them, 8 above and below the row. Title row kept on the start page.

**Where.** `apps/storefront/pages/shelves.js` (`Row`), `home.css`, `scripts/site.js` → `initShelvesRow`.

**To remove with 0269.** `Row`, `initShelvesRow`, the CSS block.
