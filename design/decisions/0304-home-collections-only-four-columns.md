# 0304 — Home: the collections are the entry points, no genres column, 4 tiles per row

**Date.** 2026-12-27 · **Status.** accepted (a try) · **Asked by.** Gio ("forse non mi servono i Genres and tags on the home. E preferirei 4 colonne di dischi … sia desktop che mobile. alla fine i miei entry points sono i collections") · **Changes.** [0120](0120-home-v2.md) (side column), [0266](0266-home-links-picked.md) / [0302](0302-home-links-list-and-size.md) (the links are no longer shown on the home)

**Context.** The home had a side column (3 of 12) with the genre and tag links Gio picks in admin, next to the shelves (9 of 12, 3 tiles per row). The collection cards under the intro already do the job of entry points.

**Decision.**
- The home has no side column, on desktop and mobile: intro, collection cards, then the shelves and the newsletter box across all 12 columns.
- Desktop: 4 tiles per row (gap gutter/small, rows medium-small). New in and Recent stay 12 records each = 3 rows of 4. The newsletter box is 2 of the 4 tile columns (the same 6 page columns as before). The list view uses the full width.
- Mobile: unchanged apart from the links going away: one full-width tile per row with its swipe gallery (4 columns do not fit a phone).
- Easy to undo: `genresOf`, Gio's saved list (`site_texts` `home.links`) and admin → Collections → "Genres and tags on the home" stay as they are; only the home stops rendering `GenreLinks`.
- `/shelves/` (temporary, 0269) keeps the old split: its tree in the side column, 3 tiles per row.

**Rule.** The home's entry points are the collection cards; the home has no genres column. Home tiles: 4 per row on desktop, 1 on mobile.

**Where.** `apps/storefront/pages/home.js`, `apps/storefront/home.css` (`.home-main--full`). Figma page `Home`: Home - desktop / Home - mobile.

**Open (design/open.md).** The admin field "Genres and tags on the home" now changes nothing in the shop: remove it, or keep it for a return of the links.
