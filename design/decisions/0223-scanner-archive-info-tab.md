# 0223 — Scanner Archive: Info tab (the record's words, from Discogs or by hand)

**Date.** 2026-12-15 · **Status.** accepted · **Asked by.** Gio ("oltre a Scans e Samples voglio anche un tab Info dove posso o pullare da Discogs o inserire manualmente le informazioni").

**Rule.** In the Archive the third tab (⌘3, where the Shop has Price) is **Info**.
- Centre: a **Discogs** block (field "Discogs release": link or number, button **Pull from Discogs**) and a **Record** block with the `manual record form` fields of Add by hand (Artist, Title, Label, Cat no, Year, Format, tracks Side + Track).
- Right column: the record head, a note, **Save** (⌘S), and a status line.

Pull fills the form only; nothing is saved until Save.

**Save.**
1. The admin's Personal collection listing first, through `admin_save_listing` with `listing_id`. The function replaces samples as a whole, so everything else of the listing is read and sent back unchanged: photos, notes, conditions, and samples on their lines.
   - Kept as they are: country, macro genre, the label's id (same label), the year's precision (same year), the artist chips and printed credit of a line whose artist did not change, and the tags.
   - Genres are sent only when they came from Discogs (with the record's tags sent back).
   - The record title goes in `custom_title` when it is not just its tracks.
2. The copy number is picked first; if it or the admin save fails, nothing changes anywhere.
3. Then `archive.json` and every Rips file of the record (Label, Full scan, Mp3, Wav, Video), renamed to the new Rips names together with the session assignments and export records. The MP3 and WAV tags are rewritten by the next sync.
   - A name taken by another file is kept and reported.
   - The copy number is chosen ignoring the record's own files.

**Refused.** Picking a Discogs release that is already in the admin, for a record that has clips. The copy would join that release and leave its own samples behind; change the pressing in the admin.

**Known limit.** Clips (in the admin and on the Mac) stay on their track number. A Discogs pull that reorders or adds tracks before them moves them to another title: check the clip slots after such a pull.

**Where.** `apps/scanner/Sources/` → `ArchiveViews.swift` (`RecordForm`, `RecordFields`, `InfoPanel`, `InfoColumn`; Add by hand uses the same fields), `DraftSession.swift` (`loadInfo`, `pullFromDiscogs`, `saveInfo`), `Backend.swift` (`updatePersonal`), `RipsMigration.swift` (`renameRecord`), `SamplesViews.swift` (tab). Figma page Scanner: screen "Scanner v4 - archive, info".
