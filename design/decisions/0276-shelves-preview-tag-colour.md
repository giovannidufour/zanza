# 0276 — Shelves preview: a tag shelf is on surface/support-2 in the shop too (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("su staging non vedo i tag di colore diverso, li vedo sempre tutti in support 1, mentre dovrebbero essere support 2, anche nella colonna dei filtri di sinistra")

**Context.** [0274](0274-shelf-kind.md) coloured the kinds in the admin only and left the shop as it was. He expects the same reading in the shop.

**Rule.** On `/shelves/` and `/shelves/<id>/` a shelf whose kind is **tag** is on `surface/support-2`: its entry in the tree of the side column and, when it is the open shelf, its chip in the active-filter row. Genres and containers stay on `surface/support-1`. Replaces "the shop does not show the kind" of 0274.

**Not covered.** The record tags on cards and PDPs (real shop tags vs genres) keep `surface/support-1`: a separate decision if he wants them apart too. The mobile menu levels show no colour.

**Where.** `apps/storefront/pages/shelves.js` (`data-kind`), `home.css`.
