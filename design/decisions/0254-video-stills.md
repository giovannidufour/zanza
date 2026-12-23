# 0254 — Scanner: side images in 1:1, 3:4, 9:16

**Date:** 2026-12-23 · **Status:** accepted

**Context.** Gio (2026-12-23) wants the images of each side too, in the same shapes as the videos (1:1, 3:4, 9:16): for a reel cover ("Edit cover → Add from camera roll"), a carousel post (which Instagram does not turn into a reel) or Stories. Scanner first; admin later if needed. A first version wrote a JPG next to every video; Gio, same day: the images must be independent of the videos, in their own tab next to Samples, for Shop and Archive. He may later ask to remove some of these functions, so they stay in one block.

**Decision.** A new **Images** tab next to Samples (Gio); its place takes ⌘3, so Price / Info (0223) move to ⌘4, in both Shop and Archive. The centre shows each label side (Label A, Label B) in the three shapes, as previews, with a tick under each **1:1 / 3:4 / 9:16**; the right column has the record, the folder and how files are named.
- A ticked shape is a JPG of that side's label scan, the same picture as that shape's video (0251: label full frame for 1:1; label 1368 px on the grooves of the whole-record scan for 3:4 and 9:16), JPEG 0.92, sRGB.
- Named after the label image: `<label name>.jpg`, `<label name>_3x4.jpg`, `<label name>_9x16.jpg`, in the videos folder (Shop) or Rips/Video.
- Kept up to date by itself (0144): made when missing or older than its label / whole-record scan. Unticking moves it to the Trash with Undo. No clip or video needed.
- Ticks follow the record when it is renamed (Rips) or moved between Shop and Archive; the images are then made in the new place.

**Rule.** Side images are independent of clips and videos; one tick per side per shape.
