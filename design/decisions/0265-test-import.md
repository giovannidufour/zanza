# 0265 — Test import: ripped MP3s become test listings, deleted by batch (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary · **Asked by.** Gio ("caricare in bulk tutta una serie di dischi che io ho rippato… per capire in quale categoria metterli… mettimi dei prezzi fittizi e anche delle conditions fittizie… identificassi tutti gli MP3 che appartengono allo stesso LP e me li organizzassi con i sample organizzati in modo corretto") · Figma: none (a throwaway tool, built only from existing components).

**Context.** To try the taxonomy in admin → Play on many records Gio wants his old rips (MP3 with ID3 tags, a cover inside, good file names) in the admin and on the staging shop, without making listings one by one, and to remove them when he is done. It is not a feature of the store.

**Rule.**
- Admin page `#test-import` (no menu entry): drop MP3s or folders. Tags are read in the browser (ID3v2.2–2.4: title, artist, album artist, album, label, track, year, catalogue number, Discogs release id, cover); file names fill what the tags lack (`Artist - Title [LABEL 7"]`, `A1. …`, `01 - …`).
- Files of one LP are one record: the same Discogs release id in the tags, else the same album (+ album artist, + folder). Two records confirmed on the same Discogs release become one (the A and B side of a 7" as two files). A file can be taken out of a record ("Not this record").
- Review one record at a time: Discogs proposals from the tags (`discogs-lookup` `fields`, or the release id in the tags), search again or paste a link, use the tags as they are, or skip.
- Import = one sale listing per record, published, with a made-up price and grading (7" generic sleeve, LP / 12" original sleeve). Each file is the sample of its track: by title, then the side position in the name, then the track number, then the tracks left in order; the rest are additional samples. The cover in the tags is the photo. A Discogs release already in the admin is skipped (its real copy would share the release and lose its samples and genres).
- The marker is `listings.import_source = { tool: 'test-import', batch, files, imported_at }` (column of migration 0001): no migration.
- Delete batch: a CSV of each record's genres, tags and shelf in Play downloads first, then `admin_delete_listings` (photos and samples to the media trash). Play answers of deleted releases stay, unread (0054).
- Before the shop opens to the public no test batch may be left. Once the batches are gone the tool goes too: `apps/admin/test-import.js` + `.test.js`, the `#test-import` route and `window.HighmuzikAdmin` in `admin.js`, its line in `index.html` and `build.js`, this decision becomes superseded.

**Where.** `apps/admin/test-import.js` (logic + page), `apps/admin/test-import.test.js` (`node apps/admin/test-import.test.js`), `apps/admin/admin.js` (route, `window.HighmuzikAdmin`), `apps/admin/index.html`, `apps/admin/build.js`.

**Addendum (2026-12-25, Gio: "prima tu facessi un'analisi, mi proponessi solo quello su cui hai dei dubbi… la search di Discogs vorrei vedere i risultati mentre digito… più automatismi che puoi").**
- After the drop every record is analysed on its own: proposals from the tags (then plain words when the tags find nothing), the three most likely read in full and checked against the files (`verifyRelease`: every title is a track, the artist matches, the label in the tags matches, enough tracks). Sure = confirmed without Gio; among several sure pressings the best score wins (catalogue number first).
- Gio reviews only the records the analysis is not sure about, with the reason ("2 of 3 titles are not tracks of this release"). The search there works while typing, the same hook as Create listing (0156). Every match, automatic or his, is listed with a Change button before the import.

**Addendum 2 (2026-12-25, after the first real run).**
- The Scanner's own tags (album artist "Gio", album = label + format) are read as label + format: they no longer group different records of one label, nor search Discogs for "Gio".
- Samples go up as they are, not converted to 128 kbps nor levelled (Gio: "puoi tranquillamente caricare gli MP3 come sono").
- Failed records can be imported again (Retry) without losing the matches; an upload error names the file and its size.

## Addendum 3 (2026-12-25)

- Every record starts importing as soon as it is matched (automatically or by Gio), one at a time, while the review of the doubtful ones goes on. No Import button: the Matched list shows each record's import state, with Retry for the failed ones.
- A record whose files are already in a test batch (by file name), or whose Discogs release is already in the admin, is skipped: dropping the same folder again after a reload does not import twice.
- Recognition: titles compared without "version / dub / mix" words, 7" sides of the same label paired, any album ending in 7"/10"/12" read as the label, several Discogs searches per record (label + title, artist + title, title alone).
