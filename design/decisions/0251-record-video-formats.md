# 0251 — Record videos in three formats: 1:1, 3:4, 9:16 (label big, on the record's grooves)

**Date.** 2026-12-23 · **Status.** accepted, to try on Instagram · **Asked by.** Gio ("dammi l'opzione di esportare il video in vari formati, sia 1:1 che 3/4 che 9/16, sia in admin sia nella desktop app"; then "l'etichetta grande come negli esempi, ma per i 9/16 le bande in alto e in basso con i solchi del disco"). Extends 0177, 0180, 0191, 0195, 0235. Figma: `uploads` → `file item` video row and `combined video` get a `Format` select; Scanner → `clip slot` outputs row gets one tick per format.

**Context.** The square video (0180) is right for YouTube, but Instagram now shows a profile grid in 3:4 (the centre 1080 × 1440 of a 9:16 reel) and a Reels tab in 9:16. A square reel shows there cropped in ways Gio does not want. He wants the label almost whole in the grid and big in the Reels tab, and does not mind how the opened reel looks.

**Decision.**
- A **Format** choice wherever a video is made: admin → Samples (each sample's video row and the A+B row, a select next to Make video) and the Scanner (one tick per format on each clip slot, see below).
- **1:1 (YouTube)**: unchanged, 1080 × 1080, the label full frame, at least 3:01 (0235).
- **3:4 (Instagram grid)**: 1080 × 1440. **9:16 (Reels, Stories)**: 1080 × 1920. In both the label is **1368 px** (95 % of the 1440 px the grid shows), centred, its sides cut, and the video lasts **exactly the samples** (Instagram does not recommend reels over 3 minutes).
- Around the label, instead of black: the **record's grooves**, from the whole-record scan of the same side (Scanner: Full scan / originals folder; admin: `original_keys` at the photo's position), scaled so that its label lies exactly under the label photo. Without a whole-record scan the bands are black.
- File names: `<name>.mp4` (1:1), `<name>_3x4.mp4`, `<name>_9x16.mp4`. The server reads the format from the job's name, so no new column.

**Rule.** A record video is 1:1 (label full frame, ≥ 3:01) or 3:4 / 9:16 (label 1368 px centred on its own grooves, as long as the samples); the format is the end of the file name.

**Scale of the grooves.** Scanner: label and whole record are cut from the same scan at the same scale, so label px ÷ whole px is the ratio. Admin and server: both photos are stored at 1600 px, so the ratio is picked among the scans we make (3.8" in 180 mm, 4" in 216 mm, 3.8" in 260 / 310 mm) by comparing the label with the centre of the whole record (pixel difference in the browser, SSIM in ffmpeg).

**Where.** `apps/admin/admin.js` (`VIDEO_FORMATS`, `GROOVE_RATIOS`, `grooveScale`, `makeVideo`, `formatSelect`), `apps/admin/admin.css`, `.github/scripts/render-video.sh` (format from the name, `groove_ratio`, one still per part), `supabase/functions/render-video/index.ts` (start answers `name` and each part's `whole`), `apps/scanner/Sources/VideoExport.swift` (`VideoFormat`, `groovesImage`), `AppModel.swift` (`videoFormat`, `wholeScan`), `SamplesViews.swift` (`VideoFormatField`).

**Scanner: one tick per format (same day, Gio chose it over a global select and over a Make video button).** The first version had one "Video format" select in the Export panel: changing it remade the video of every ticked clip in the new shape and lost track of the old files. Now each clip slot has **Video 1:1 / 3:4 / 9:16** ticks next to WAV (1:1 = the Video tick of 0177). Each ticked format is its own file, made and kept up to date by itself like the rest of the Scanner (0144); unticking one moves only that file to the Trash, with Undo. A slot with only its written files (0234) has the same ticks, made from the written file. Renames and moves between Shop and Rips carry the `_3x4` / `_9x16` files too.
