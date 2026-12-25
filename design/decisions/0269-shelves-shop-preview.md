# 0269 — Shelves preview in the shop (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary · **Asked by.** Gio ("una pagina temporanea in staging, strutturata come la home, però che abbia a sinistra come elementi cliccabili la stessa struttura che io ho in shelves, in particolare view 2… una PLP alternativa in cui viene sempre mostrata la stessa alberatura… quello selezionato in alto con il close… highlighted… se faccio modifiche al shelf, che sia automaticamente riflesso su staging") · Figma: page `Play` → `note: play` only (no screen drawn).

**Context.** The shelves of admin → Play → Which shelf are candidate categories. To judge them he has to see them where they would live: the shop, with real tiles, samples and the grid / list views.

**Rule.**
- **/shelves/** is laid out as the home: the side column holds the whole tree of the view (every level, each level 16 under the one above, each a link with the number of shop records under it, then "All"); the main column has one home shelf per shelf of the board, with Play all and the grid | list toggle of the home (same classes, same remembered choice).
- **/shelves/<shelf id>/** is the page of one shelf or sub-shelf: the same tree with the open shelf marked (1px border divider/strong, `aria-current`); above, the `active filter` row with the open shelf as a removable chip named by its path (remove → /shelves/); the records under it, sub-shelves included.
- Records: every public record that is not in the Bargain crate, sold last. A placed record the shop does not show is simply absent.
- Nothing in the shop links to these pages (replaced by [0270](0270-shelves-preview-header-tab.md): a header tab). Nothing sent = no pages.
- **Which view.** admin → Which shelf → Edit views → "Show this view in the shop" picks it. While that view is on show in the admin, every change (names, shelves, places) is sent by itself one minute after he stops, so a session of sorting is one rebuild and not one per record. Live about 2 minutes later.

**Data.** No migration: `site_texts` row `preview.shelves` = `{ view, name, n, list, placed }` through `admin_set_text` (which requests the rebuild). The row is readable by anyone like every site text: shelf names and release ids, nothing private. `product.release.id` is now in the shop's product model, to match a placed release.

**To remove** when the categories are decided: `apps/storefront/pages/shelves.js`, its block in `build.js` and `home.css`, `content/shelves-preview.json`, the preview block in `PlayShelves`, the `site_texts` row.

**Where.** `apps/storefront/pages/shelves.js`, `build.js`, `home.css`, `data/products.js`; `apps/admin/admin.js` (`PlayShelves`).
