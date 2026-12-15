# 0224 — Move a record between the Personal collection (Archive) and the shop

**Date.** 2026-12-15 · **Status.** accepted · **Asked by.** Gio ("un modo per passare un disco da archive a shop e viceversa… nell'app, ma anche nell'admin"; "i file si duplicano per ora").

**Rule.** Only **drafts** move, because a personal record is never public. A listing that is live, sold or reserved has to be unpublished first.

**Admin.** Listings bulk actions, each confirmed with a dialog and undoable from the toast:
- Personal collection: **Move to Shop** gives a shop draft (`section sale`, `bargain false`). **Move to Bargain crate** (0221) stays.
- Listings: **Move to Personal collection**, for drafts only. It also leaves the Bargain crate, and Undo puts the record back there. The price stays saved.

**Scanner.** On the Mac, the files are **copied**, never moved:
- Archive → **Info** tab, right column: **Move to Shop**. The record leaves `archive.json`; the Rips keep their files.
- Shop → **Price** tab, right column: **Move to Archive**. The record is added to `archive.json`, linked to the same listing; the Shop folders keep their files.

Label and Full scan (Originals), MP3, WAV and video get the other side's names (SKU names ↔ Rips names), matched by image role and by clip line. A copy never overwrites; a skipped copy is reported in the caption. The clips assigned in the Samples session move to the other side's slot. Their tags are rewritten by the next sync.

**Clips without a session clip (Gio 2026-12-15).** A clip slot whose MP3/WAV is already written but whose Samples session clip is gone (session cleared, or the record was moved) still counts:
- Its chip counts it as written, and the move copies its export record along.
- Push sends it from the written file, the WAV first, else the MP3 320. That file is already trimmed and has the +8 dB of 0157, so the push only runs web-level.js, which levels to a loudness target and adds no gain on top. The boost is never applied again.

**Where.** `apps/admin/admin.js` (`ACTION.sale`, `ACTION.personal`, `moveSection`, `MOVE_TO`), `apps/scanner/Sources/MoveRecord.swift`, `AppModel.swift` (`writtenClip`, `pushPlan`, `pushItems`, `clipMedia`), `Backend.swift` (`setSection`), `ArchiveViews.swift` (InfoColumn), `Pricing.swift` (PriceColumn). Figma: Scanner page, `info save` / `price save` boolean `move`; admin bulk bar.
