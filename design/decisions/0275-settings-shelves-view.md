# 0275 — Settings: which shelves view the shop shows (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("un selettore nelle impostazioni di admin che mi possa permettere di scegliere quale delle viste degli shelves rendere visibile su staging, tipo una select")

**Rule.**
- admin → Settings has a section **Shelves in the shop** with one select, "View": `None` + every view of Play → Which shelf.
- Choosing applies **at once**, not by the page's Save: the view is copied into `site_texts` `preview.shelves` (`admin_set_text`, which rebuilds the shop), with a toast. `None` writes an empty value: no `/shelves/` pages, no Shelves tab, no Browse shelves.
- It is the same data as Which shelf → Edit views → "Show this view in the shop" (kept). While a view is shown, its changes still reach the shop by themselves from Which shelf.
- A saved value without a view reads as "none" everywhere (admin and build).

**Where.** `apps/admin/admin.js` (`ShelvesInShop`, in `Settings`; `PlayShelves` reads an empty value as none), `admin.css`. Figma: page Settings, component `select setting`.

**To remove** with 0269.
