# 0328 · Scanner A+B video

- Status: accepted
- Date: 2026-12-28
- Asked by: Gio ("nell'app puoi aggiungere un'opzione A+B come su admin?")
- Supersedes: the "admin only" part of [0191](0191-combined-a-b-video.md)

## Context
0191 made the A+B video (First sample on its Video image, then the Then sample on its own, hard cut) in the admin only. Gio now wants it in the Scanner too, with the shapes of 0251 / 0327.

## Decision
Samples tab, right column (under the export folders): `A+B video` with First / Then pickers, a Format picker (1:1, 3:4, 9:16, 4:3) and **Make A+B video**. Shown with two clips or more that have the label scan of their side (assigned in this session or already written).

- Defaults as the admin: the first clip of side A, then the first of side B.
- Each clip on the label of its side; 3:4 / 9:16 / 4:3 with the grooves of that side's whole-record scan. Each clip is boosted by itself (session clip as the MP3, written file never twice, 0226). 1:1 keeps the 3:01 minimum (0235), the last label held through the silence.
- Made once on request, not kept in sync (as the admin's download): clicking again remakes it over the file.
- Names: Shop `<sku>_<role>-<role>_<slug of the first>[_3x4|_9x16|_4x3].mp4` (the admin's A+B name) in the videos folder; Rips `<first clip name> (A+B)[suffix].mp4` in the shape's folder of 0255.

## Rule
The Scanner's A+B video uses the same parts as the admin's: First then Then, each on its own side's label, in any VideoFormat, made on request.
