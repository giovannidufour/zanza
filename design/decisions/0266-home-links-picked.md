# 0266 — Home side column: Gio picks the genres and tags

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("per la home vorrei configurare io quali elementi mettere lì e vorrei poter assegnare sia generi che tags") · amends [0120](0120-home-v2.md) · Figma: page `Collections` (BACKEND) → component `home links setting` (heading, `input` with chips, Save; border-top divider/strong, padding-top 24, field 400) and its instance at the bottom of `Collections - desktop`; note `collections`.

**Context.** The home's side column (`genre links`) listed every genre of the records for sale, A–Z, by itself. Gio wants to choose what goes there, tags included.

**Rule.**
- Admin → Collections, under the list: **Genres and tags on the home**, one chips field with every genre and tag (a tag reads "Name (tag)": a genre and a tag can share a name). The chips' order is the order on the home (to move one: remove it and add it again). Save rebuilds the shop.
- Saved as the `site_texts` row `home.links` = `{ items: [{ kind: 'genre' | 'tag', id }] }` through `admin_set_text`: no migration. Ids, not names: a renamed genre follows, a deleted one drops out.
- Shop: genre → `/sale/?genre=`, tag → `/sale/?tag=`, same `GenreLinks` component (genres and tags look the same). A pick with no record for sale (available, not bargain) is hidden until it has one.
- Nothing saved, or an empty list = automatic, as before: every genre with a record for sale, A–Z.

**Where.** `apps/admin/admin.js` (`HomeLinks` in `Collections`), `apps/admin/admin.css` (`.admin-home-links`), `apps/storefront/data/products.js` (`homeLinksFromSupabase`, `loadHomeLinks`), `apps/storefront/build.js`, `apps/storefront/pages/home.js` (`genresOf`).
