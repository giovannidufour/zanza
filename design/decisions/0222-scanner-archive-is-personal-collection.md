# 0222 — Scanner Archive = the admin's Personal collection

`2026-12-15` · accepted (Gio: "vedi tu come gestire admin e app", intent: one catalogue of his records with audio files, ID3 tags and images) · amends 0218 (Archive stays local) · Figma: BACKEND → `Scanner` → "Scanner v4 - archive, scans" status line; notes frame "notes · v4 archive (rip mode)" (paragraph 0222)

**Context.** After 0221 there were two catalogues of Gio's own records:
- the Scanner's Archive (`archive.json` in the Rips folder, local, 0218)
- the admin's Personal collection (listings of section `personal`)

Records photographed from the phone did not appear in the Archive, and Archive records were not in the admin. Personal drafts also showed up in the Scanner's Shop list.

**Decision.**
- **One catalogue: the admin.** An Archive record is linked to its Personal collection listing (`ArchiveRecord.listingId`, plus its SKU and first photo). `archive.json` stays as the local cache of what only the Mac needs: copy number, naming generation and the Discogs positions that decide Label A / B and the clip roles.
- **Sync** runs when the Archive opens, on Update and after sign-in, and only while signed in:
  1. A local record not in the admin yet is created there once. With a Discogs release it goes through `scanner-draft` (force), then its section is set to `personal`. Without one, `admin_save_listing` saves it by hand.
  2. Every admin Personal collection record comes into `archive.json`, photo-made ones included, with Rips names, a copy number and its Discogs positions (read once).
  3. A record with no file in the Rips folders follows the admin: artist, titles, label, cat no, year, format, genres, and its copy number is recomputed. So an "Untitled record" from the phone gets its names once Gio fills it in the admin. Once it has files, its names stay.
- **New record** (from Discogs or by hand) is made in the admin first. Signed out, it stays local until the next sync.
- **Push to admin in the Archive** works for linked records, with the same row arrow and dialog as Shop:
  - It sends the record's Rips label scans (found by its own Rips names) and its assigned clips to its listing.
  - Images become WebP with sizes. Clips use the web level and MP3 128 (0192).
  - Full scans stay in the Rips folder.
- **Rips names are unchanged** (`Artist - Title [LABEL FORMAT]`), and so are ID3 tags, folders and the WAV / MP3 / Video output (0218).
- **Shop** lists only shop drafts: the Personal collection ids are left out of its list.
- No Edge Function change. Everything goes through the app's own admin session (PostgREST, RLS `listings_admin`) and the existing `scanner-draft`.

**Rule.** The admin is the catalogue of Gio's records. The Scanner's Archive is a view of it plus the local Rips files.

**Open.**
**Phone photos (Gio 2026-12-15).** Photos taken with admin → Take photos are this Mac's scans: on sync, Label photo n goes to `Rips/Label` and Full original n to `Rips/Full scan`, both with the Rips name of role n (`fetchPhotos`), only where that role has no file yet. So they fill the scan slots, are pushed like scans and become the ID3 cover. A scan made on the Mac is never replaced. `fetched` (file → size) remembers these copies: while untouched they do not freeze the record's names (renamed and downloaded again when the admin's words change), are never pushed back and do not make a second copy ` (2)`.

1. A linked record whose listing leaves the Personal collection (deleted, or moved to the Bargain crate) stays in `archive.json` as it is.
2. The Archive row's push tooltip says "Push SKU" with no number (shop wording).

**Where.** `apps/scanner/Sources/` → `Archive.swift` (`listingId`, `replace`, `assignCopy`, `hasFiles`), `Backend.swift` (Personal collection), `DraftSession.swift` (`syncArchive`, `linkToAdmin`, `fetchPhotos`, Shop filter), `AppModel.swift` (Archive push), `ArchiveViews.swift`, `ContentView.swift`.
