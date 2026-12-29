# 0357 — Scanner: video from an image and an audio file

**Date.** 2026-12-29 · **Status.** accepted · **Asked by.** Gio ("creare video con le stesse logiche dell'app, però partendo da un'immagine e un file audio… scansioni di dimensioni 7 pollici… non tagliate sull'etichetta"; "non voglio nessun tipo di modifica sul volume dell'audio") · **Builds on.** [0177](0177-scanner-clip-videos.md), [0251](0251-record-video-formats.md), [0153](0153-scanner-label-crop-by-record-size.md)

**Decision.**
- Scanner → Videos tab, section **From an image and an audio file**, always there (no draft or record needed): Image field + Audio field (click to choose, or drop a file), one tick per shape (1:1, 3:4, 9:16, 4:3, 16:9) under a preview of each, **Make video** = one job per ticked shape.
- The image is always a 7" scan cut to the **whole record** (the 180 mm square of 0153, centred on the spindle hole). The label is its centre 96.52 mm square (3.8"), cut by the app at the scan's own resolution; the grooves around it (3:4, 9:16, 4:3, 16:9) are the image itself, at the label's scale. Same pictures as the clips' videos.
- The audio is used **as it is**: whole file, no trim, no +8 dB (0157), no level (0192). Only the encoding changes (AAC 192 kbit/s, 0253). 1:1 still gets silence up to 3:01 (0235).
- Files: `<audio file name><shape suffix>.mp4`. Shop: `<videos folder>/Free videos/`; Rips (Archive): `Rips/Video` and its shape folders (0255). A second click remakes the file over the old one.

**Rule.** Free videos never change the audio's volume; the image must be a 7" whole-record square (other sizes would cut the wrong label).

**Where.** `apps/scanner/Sources/FreeVideo.swift` (FreeVideo, FreeVideoSection), `VideosViews.swift` (VideosPanel), `VideoExport.write` with `levelled: true`.
