# 0239 — Copy a Personal collection record to the shop

**Date.** 2026-12-17 · **Status.** accepted · **Asked by.** Gio ("rendi possibile rendere draft dei dischi dalla mia collection private / archive. mi raccomando migra tutti i media").

**Rule.** **Copy to Shop** makes a new shop draft from a personal record and leaves the record in the Personal collection. Every medium comes along; nothing is uploaded again and nothing is copied in storage.

**What the draft gets.**
- A new SKU, section `sale`, not in the Bargain crate, no price: Gio prices and publishes it from Drafts.
- Release, tracks, artists, label, genres, tags, notes, grading, custom title and its links, as on the record.
- Photos (`photo_keys`) and Full photos (`original_keys`): the same R2 keys.
- Samples: with a Discogs id the draft joins the same release (0024), so it shares the release's samples and credits. Without one it gets a release of its own with the same audio keys.
- Videos: the record's finished `video_jobs` rows are copied onto the draft, so a video stays listed if the record is deleted later.
- Paid (`listing_costs`).

**Why shared keys are safe.** `admin_media_to_purge` never removes a key that a listing (`photo_keys`, `original_keys`) or a sample still uses, so deleting either copy leaves the other's media alone.

**Admin.** Personal collection → bulk action **Copy to Shop** (first in the bar, before Move to Shop), confirmed with a dialog; the toast's Undo deletes the new drafts. Move to Shop (0224) stays for a record that leaves the collection.

**Where.** `apps/admin/admin.js` (`ACTION.copy`, `copyToShop`, `copyOne`, `LISTING_FULL`). No migration, no Edge Function change. Figma: admin bulk bar of the Personal collection.
