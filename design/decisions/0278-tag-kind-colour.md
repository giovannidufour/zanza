# 0278 — A tag is on surface/support-2 everywhere, a genre on surface/support-1

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("anche nelle PDP, cioè ovunque, i generi sono di un colore, i tag sono di un altro colore, questo site-wide")

**Context.** Genres and the shop's own tags share one tag group (decisions 0031, 0048) and looked the same. [0274](0274-shelf-kind.md) and [0276](0276-shelves-preview-tag-colour.md) told them apart only for shelves.

**Rule.** `Tag` has a `kind`: **genre** (default) on `surface/support-1`, **tag** on `surface/support-2`. Wherever the shop shows a record's genres and tags, each carries its kind: product cards (PLPs, search, collections, home list view, "More for sale"), the PDP, the links of the home side column (0266), the shelves preview (tree and mobile row), the listing preview in the admin. Order unchanged: genres first, then tags. A name that is both stays a genre.

**Accessibility.** Colour is the only difference and the two greens are close: the kind is not conveyed to someone who cannot tell them apart, and it is not announced. Accepted for now because the link itself says where it goes (genre or tag filter); a non-colour cue is in `design/open.md`.

**Not covered.** The chips of the active filters (PLP, filters layer) stay on `surface/support-1` whatever they filter by. `frontend-dark`: `surface/support-2` still points at support-1 there.

**Where.** `packages/ui/components.js` (`Tag` `kind`, `ProductCard`, `GenreLinks`), `components.css`, `apps/storefront/pages/shell.js` (`tagLinksOf`), `pdp.js`, `home.js`, `shelves.js`, `apps/admin/admin.js` (`previewTags`). Figma: `tag item` variant `kind` (genre | tag).
