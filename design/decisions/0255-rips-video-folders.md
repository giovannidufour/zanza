# 0255 — Rips: one folder per shape inside Video

**Date:** 2026-12-23 · **Status:** accepted

**Context.** Gio (2026-12-23) made folders inside Rips/Video so the shapes of 0251 / 0254 do not mix. Shop stays as it is for now ("non per ora"); files already exported are not moved ("non penso ce ne sia bisogno").

**Decision.** Rips only:
- 1:1 videos stay in `Video` (as before, so nothing is made again).
- 3:4 and 9:16 videos go to `Video/Videos 3x4` and `Video/Videos 9x16`.
- Side images (0254) go to `Video/Photos 1x1`, `Photos 3x4`, `Photos 9x16`.
- File names keep the shape suffix (`_3x4`, `_9x16`), Gio's choice. Folders are made when first needed.
- Gio's own folder was named `Videos 4x3`; the app uses `Videos 3x4` (the shape is 3:4, portrait), as proposed to him.
- Renames (Rips names) and moves between Shop and Archive read and write these folders.

**Rule.** In Rips a shape's file lives in its own folder; the name still says the shape.
