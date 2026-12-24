# 0257 — Admin: every page is full width

**Date.** 2026-12-24 · **Status.** accepted · **Asked by.** Gio ("vedo che nell'admin c'è un max width dei contenuti di 1024, ma in realtà vorrei che i contenuti in admin fossero full width") · Figma: BACKEND screens drawn in a 1024 frame are to be widened (see `design/open.md`). Extends [0163](0163-listings-full-width-overview-columns.md).

**Context.** The admin page was capped at 1024, with Create / Edit, Listings, Play → Checklist / Which shelf and the genre / tag page already full width as exceptions. On a wide screen the other pages (Dashboard, Orders, Offers, Attributes, Collections, Shipping, Settings, Content, Personal collection) left half the window empty.

**Rule.** The admin page has no maximum width: lists, tables and grids take the window, with the 24px page padding. A form or a column of text keeps its own width where it has one (sign in 315, Content form 480 / 640, a Play round 560, Take photo 560): a field or a line of text does not get better by being 1800px long.

**Where.** `apps/admin/admin.css` (`.admin`, the `:has()` exceptions removed).
