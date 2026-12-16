# 0228 — Scanner Archive: Push all and Delete record

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("un push all anche per la sezione archive. e poter eliminare dischi dall'app nella sezione archive").

**Push all.** The Archive Records list has the same `push all` row as the Shop (0165): it pushes every listed record linked to the Personal collection that is out of sync, one question for the batch. Texts say "record" instead of "draft". Replaces 0218's "no Push all in the Archive".

**Delete.** Info tab → *Delete record* button (Figma `info save`, boolean `delete`) (under Move to Shop), or right-click a record → *Delete Record…*; → one confirmation (no undo). The record is deleted from the admin's Personal collection (`admin_delete_listings`: photos and samples go to the media trash) and from `archive.json`. Its files in the Rips folders stay on the Mac. Only a listing still in section `personal` is deleted; a record moved to the shop must be deleted in the admin. A record in the admin needs the Scanner signed in.

**Where.** `apps/scanner/Sources/` → `AppModel.swift` (`pushAllPending`, `pushAllStatus`), `ArchiveViews.swift` (row, context menu), `DraftSession.swift` (`deleteRecord`), `Archive.swift` (`remove`), `Backend.swift` (`deletePersonal`).
