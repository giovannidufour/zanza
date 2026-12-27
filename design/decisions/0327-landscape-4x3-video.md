# 0327 — 4:3 landscape record videos and images

**Date:** 2026-12-28 · **Status:** accepted

**Context.** Gio (2026-12-28): a 4:3 video, from both the Scanner and the admin, as tall as the label crop but drawn from the whole-record scan, so the grooves show to the left and right of the label.

**Decision.** A fourth shape next to 0251's 1:1 / 3:4 / 9:16:
- **4:3** = 1440 × 1080, the label 1080 px (as tall as the frame, nothing cut), centred on the grooves of the same side's whole-record scan at the label's scale (0251); black where there is no whole-record scan. As long as the samples (no 3:01: a landscape video is never a Short).
- File suffix `_4x3` (`<name>_4x3.mp4`, side images `<label name>_4x3.jpg`). The server reads it from the job name like the others: no migration, no function change.
- Admin → Samples: `4:3 (landscape)` in the Format select (each sample and A+B).
- Scanner: a 4:3 tick on each clip slot (videos) and in the Images tab (0254); in Rips they go to `Video/Videos 4x3` and `Video/Photos 4x3` (0255).

**Rule.** 4:3 = label at full height on its grooves; same table in admin.js (VIDEO_FORMATS), render-video.sh and VideoExport.swift.
