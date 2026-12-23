# 0254 — Scanner: each video's image as a JPG next to it

**Date:** 2026-12-23 · **Status:** accepted

**Context.** Gio (2026-12-23) wants the images of each side too, in the same shapes as the videos (1:1, 3:4, 9:16): for a reel cover ("Edit cover → Add from camera roll"), a carousel post (which Instagram does not turn into a reel) or Stories. Scanner first; admin later if needed.

**Decision.** Every video the Scanner makes gets its still frame as a JPG with the same name: `<name>.jpg`, `<name>_3x4.jpg`, `<name>_9x16.jpg`, in the same folder (Shop videos folder / Rips Video). Same picture as the video (label full frame for 1:1; label 1368 px on its grooves for 3:4 and 9:16, 0251), JPEG quality 0.92, sRGB.
- No new tick: the format ticks of 0251 make both. Unticking a format, unassigning a clip or moving / renaming a record handles the JPG with its video (Trash with Undo, same rules).
- Made when the JPG is missing or older than its video, so videos made before this get their images on the next sync, and a remade video (new label scan) gets a new one.

**Rule.** A Scanner video never goes without its JPG of the same name; images follow their video's tick.
