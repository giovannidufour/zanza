# 0341 · Scanner Videos tab

- Status: accepted
- Date: 2026-12-28
- Asked by: Gio ("solo questi nuovi aspetti del video, cioè fare il video A più B, fossero in un altro tab dell'app scanner che possiamo chiamare videos")
- Supersedes: where the A+B box of [0328](0328-scanner-a-b-video.md) lives (it was in the Samples right column)

## Context
The Samples right column got crowded with the A+B box. Gio keeps the automatic per-clip video ticks in Samples and wants the made-on-request videos in a tab of their own, with room for any order of clips: A only, A+B, B+A, A+C, C+A+B…

## Decision
- New tab **Videos** after Images: ⌘4. Price (Shop) and Info (Archive) move to ⌘5.
- Centre: "Clips in the video", a numbered list of the record's clips in their order, each with move up / move down / remove, plus **Add clip** (any clip that is assigned or written and whose side's label is scanned; a clip can come more than once). It starts as the admin's A+B (first of side A, then first of side B), and **Reset to A+B** brings that back. Then come Format (1:1, 3:4, 9:16, 4:3, 16:9), **Make video** and the file name.
- Right: the record, the videos folder (Shop) or Rips folder, and a note.
- Same rendering as 0328: each clip on its side's label, hard cuts, each boosted by itself. Made on request, not kept in sync.
- Names: Shop `<sku>_<role>-<role>…_<slug of the first>[shape].mp4` (one clip = that clip's own name, as its Samples video); Rips `<first clip> (A1+B1)[shape].mp4`.
- The order is kept per record while the app is open (not saved).
- With 0340, every Scanner text loses its middle dot. Lists take a comma; a label and its value take a colon.

## Rule
Videos made on request (any clips, any order) live in the Videos tab; Samples keeps only the automatic per-clip ticks.
