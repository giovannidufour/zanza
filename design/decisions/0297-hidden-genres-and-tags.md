# 0297 — Genres and tags can be hidden in the shop; admin table rows have a hover state

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("nella vista attribute affianco ai generi e tags la possibilità per ognuno che sia visibile o invisibile nello store"; "e anche stato di hover su ogni riga in admin").

**Decision.**
- Attributes → Genres and Tags: a column "In the shop" with a checkbox per row, ticked = shown (the default). It saves at once (`genres.hidden` / `tags.hidden`, migration 0062) and asks for the shop rebuild. On phone the row says "Hidden in the shop" (no control there yet).
- A hidden genre or tag stays on its records and everywhere in the admin. The shop build leaves it out of what it prints or filters by: tags on cards and record pages, PLP filters, home links, search. A genre inside a hidden genre moves up to the nearest shown one in the filter tree ([0296](0296-nested-genres-in-filters.md)).
- Collections still match hidden genres and tags (`release.genres_full` / `tags_full`): a hidden tag can feed a collection without being printed.
- Every `.admin-table` body row gets `surface/hover` under the pointer (hover-capable devices only).

**Rule.** Hidden = never visible to a buyer, still usable by Gio.

**Figma.** Page Attributes, screens genres and tags: columns "Inside" and "In the shop", first row in hover. The checkbox became a toggle the same day ([0298](0298-toggle.md)), on phone rows too.
