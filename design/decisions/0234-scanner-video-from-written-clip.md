# 0234 — Scanner: make a clip's video later, from the file already written

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("generare i video anche dall'app desktop e anche a posteriori, non solo quando assegno il file WAV … un giorno la apro e dico ok, fammi il video di questo disco"). Extends 0177. Figma: BACKEND → `Scanner` → `clip slot` new variant `state=written` (2716:18069).

**Context.** The square video of 0177 was made only while the clip was assigned from the Zoom session: once the session was cleared (or the record moved, 0224) the slot looked empty and the Video tick was gone, so a video could no longer be made from the Mac (only from the admin's server Make video, 0195).

**Decision.**
- A clip slot with no session clip but with its MP3 / WAV already written shows **"Written · drop a clip to replace"** and a **Video** tick (no WAV tick, no play, no x: those belong to the session clip).
- Ticking it makes `<name>.mp4` from the written file (WAV first, else the MP3 320) + the label scan of that side, same render as 0177 (1080 square, H.264 + AAC). The written file already has the +8 dB of 0157: **no second boost** (as 0224 / 0226).
- It stays automatic like 0177: a new label scan of that side remakes it; unticking moves it to the Trash with Undo. A video already made with the session clip is kept as it is (no remake on opening the record). No label scan of that side, no video.
- MP3 and WAV are never rewritten by this path. Shop and Archive (Rips/Video) alike.

**Rule.** Any clip whose audio exists on the Mac can get its video at any time; a video never goes out without the label of its own side, and audio is never boosted twice.

**Not covered.** A live listing whose audio exists only in the admin (no file on the Mac): use admin → Make video (0195).

**Where.** `apps/scanner/Sources/AppModel.swift` (`writtenVideo`, plan/sync `PlannedVideo`), `VideoExport.swift` (`levelled`), `SamplesViews.swift` (`ClipSlotRow`).
