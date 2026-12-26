# 0283 — Collections: single records added by hand

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("nelle collection vorrei poter anche associare dischi individuali").

**Decision.**
- Database (migration 0057): `collections.release_ids` (uuid[]), the releases added by hand. A collection needs at least one rule or one record.
- A record is in a collection when it matches the rules ([0174](0174-collections.md)) **or** was added by hand (`packages/collections` → `matches`, `byHand`, `hasAny`). A collection can be made of hand-picked records only.
- Admin → Collections → a collection: field **Records added by hand** (EntityField, search by name or SKU among the records in the shop, no create) after Tags. In the Records list those rows say "Added by hand"; the list's Rules column adds "Added by hand: N".
- The order in the shop does not change: Gio's Live order, sold last.

**Rule.** Collection = rules OR hand-picked releases; stored by release id, so every copy of that release is in.

**Where.** `supabase/migrations/20261226100000_collection_records.sql`, `packages/collections/collections.js`, `apps/admin/admin.js` (`CollectionForm`), `apps/storefront/build.js`.

**Not yet.** Removing a single record that the rules bring in (an exclude list). Own order inside a collection. Figma: the field reuses `entity field`; the collection screen is not redrawn (design/open.md).
