# 0236 — Scanner: reorder images by drag again; in the Archive the admin gets the new order

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("vorrei da app poter riordinare immagini di archive … anche di oggetti precedenti … non riesco"). Fixes 0138's drag reorder, extends 0222 / 0225. Figma: BACKEND → `Scanner` → `image slot` boolean `drop line`.

**Context.** The Images list (Scans tab) reordered with `List.onMove`. Since 0225 the whole row takes a click (an empty position becomes the next scan) and the thumbnail opens the lightbox: on macOS those clicks took the mouse-down and rows could no longer be dragged, in Shop and Archive alike. And in the Archive a reorder was local only: the admin's downloaded photos (`fetched`) lost their mark under the new names (they looked like scans: pushed back, names frozen), and the admin's Personal collection kept the old order (Push is fill-only, 0229).

**Decision.**
- A scanned row is dragged with SwiftUI drag and drop (not `List.onMove`): it lands **above** the row it is dropped on; a 2 px line (`text/strong`) on top of that row shows where; the strip under the last row puts it last. Right-click also has **Move Up / Move Down**. Empty positions are not dragged but take drops (0225's gaps stay possible).
- Files are renamed as before (two passes, never overwrites).
- Archive: `fetched` follows the renamed files. Signed in, the record's admin listing gets the same new order of `photo_keys` (and of `original_keys` when there is one per photo) through PostgREST, only when the admin has as many photos as the Mac has scanned positions and they did not change meanwhile; same keys, so nothing goes to the media trash. Otherwise the caption says to use **Push and Replace Admin Files**.
- The sync downloads admin photos by key (`fetchedKeys`), not by position: a reordered photo is never downloaded a second time. Records fetched before this decision are read once by position, then by key.
- Works for every record already in the Archive (no migration, no Edge Function change).

**Rule.** Any reorder made on the Mac is the order everywhere: file names, the admin listing, and later syncs never undo it.

**Not covered.** Shop drafts: the reorder stays local (their admin order changes with Push and Replace).

**Where.** `apps/scanner/Sources/AdminPanel.swift` (`slotList`, `SlotDrag`, `ImageSlotRow.dropAbove`), `DraftSession.swift` (`move`, `moveScan`, `archiveReordered`, `fetchPhotos`), `Backend.swift` (`reorderPhotos`), `Archive.swift` (`fetchedKeys`).
