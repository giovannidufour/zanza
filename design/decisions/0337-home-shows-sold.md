# 0337 — The home shows sold records too

`2026-12-28` · accepted (Gio: "i sold out visibili anche in home") · amends 0232 · Figma: no change (the tile already has the sold state of the card: disabled "Sold out")

**Context.** Since 0334 sold records stay mixed in the PLPs to show the shop sells. The home's New in / Recent shelves still took only available + reserved records.
**Decision.** New in and Recent take the sale records (no Bargain crate) available, reserved or sold, in the admin Live order. A sold tile reads "Sold out", disabled (site.js, as the cards). Admin → Live's home rank (0233) counts sold records too, so the 1–12 numbers match; tick "Show sold out" (0335) to see them.
**Rule.** The home shelves and the admin home rank use the same statuses: available, reserved, sold.
**Where.** `apps/storefront/pages/home.js` (`onSale`), `apps/admin/admin.js` (`homeRank`).
