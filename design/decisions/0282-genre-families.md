# 0282 — Genre families: a genre can contain other genres

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("un genere può contenere altri generi … ad esempio un genere dancehall può contenere tutti gli stili di dancehall che sono altri generi", "vorrei mantenessi il link"; "inoltre vorrei poter assegnare generi o tag ad ogni shelf").

**Decision.**
- Database (migration 0056): `genres.parent_id` → the genre this one is inside. Any depth, one parent, no loops (`genre_parent_loops`). Same model as label families ([0238](0238-label-families.md)). `admin_entity` returns `parent` and `contains`; `admin_save_entity` takes `parent_id` and `contains` (ids: the ones left out lose the parent, the ones added move here); a caller that sends neither changes nothing. No record is touched: a record keeps the genres it has.
- Admin → Attributes → a genre: **Contains** (EntityField, several chips, search of the other genres, no create) and **Inside** (one chip) under Slug. Not offered: the genre itself, as Inside the genres under it, as Contains the genres above it. The genres list has a column **Inside**.
- Shop: every record carries `release.genres_all` = its genres + every genre above them (`packages/collections` → `withParents`). The Genre filter, the home's genre links, collections with a genre rule (build and admin count) and the search match on it, so "Dancehall" lists the records of the genres inside it. Cards and PDP print only the record's own genres, as before.
- Which shelf: a shelf can point at genres and tags of Attributes (`links: [{ kind, id }]` on the shelf, Drawer field **Shop genres and tags**). A pointer only: it changes no record and nothing in the shop.
- Tags stay flat: a tag is not inside a genre (Riddim Pick applies to any genre).

**Rule.** A genre matches its own records and those of every genre inside it; the family is defined only by `genres.parent_id`, set in admin. What a record prints is only its own genres.

**Where.** `supabase/migrations/20261226000000_genre_parents.sql`, `apps/admin/admin.js` (`AttributeForm`, `Attributes`, `PlayShelves` Drawer), `packages/collections/collections.js` (`withParents`), `packages/taxonomy/shelves.js` (`linksOf`, `setLinks`), `apps/storefront/data/products.js` (`genreParents`, `genres_all`), `apps/storefront/pages/plp.js`, `home.js`, `build.js`.

**Not yet.** The filter column lists genres flat, a parent next to its children (no indent). A shelf link does nothing by itself (no sync from shelves to records: Gio stopped that on 2026-12-26). Figma: text note on page `Play` and on page Attributes; the two fields reuse `entity field`, no new component, screens not drawn.
