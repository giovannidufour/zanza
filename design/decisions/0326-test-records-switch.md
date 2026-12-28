# 0326 — Settings: show or hide the test records in the shop (temporary)

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("vorrei un pulsante in settings che mi facesse show e hide dei dischi temporanei che ho caricato come bulk"; "i dischi della personal collection possono restare") · **Temporary with.** [0265](0265-test-import.md)

**Decision.** Admin → Settings → "Test records": a Toggle (0298) "Show test records in the shop", applied at once without Save. Off = every listing of the Test import batches (`listings.import_source.tool = 'test-import'`) leaves the shop build: no product page, no PLP / home / collection / search / shelves entry, no bag row, no wantlist match. The listings themselves are not touched: they stay live in the database and in Play. Saved in the site_texts row `test.records` = `{ hidden: true | false }` (admin_set_text rebuilds the shop; no migration). No row = shown, as before. Records copied live from the Personal collection (`collection-copy`) are not affected (Gio). The section shows only while there are test records or the switch is off.

**Rule.** Hiding test records is a build filter, never a change to the listings.

**Where.** `apps/admin/admin.js` (`TestRecordsInShop`), `apps/storefront/data/products.js` (`listing.test`, `testRecordsHidden`), `apps/storefront/build.js`.

**Figma.** BACKEND → Settings → "Settings - desktop · records per page" (2536:4664): instance `test records setting` (2851:395) of `setting` with its switch swapped to `toggle` state=on, after Records per page.

**Addendum (2026-12-27, Gio: "dovrebbero essere nascosti anche dalla sezione listings in admin").** Off also leaves the Test import records out of admin → Listings (every tab, search, bulk actions). They stay in Play and in the database; switch on again and they are back in both.
