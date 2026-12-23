# 0252 — On a phone, Download of a record video opens the share sheet

**Date:** 2026-12-23 · **Status:** accepted

**Context.** On iPhone (Chrome or Safari) admin → Samples → Download put the video in Files. Instagram's composer only picks from Photos, so every video needed a trip through Files. A web page cannot write to Photos directly; the share sheet can ("Save Video").

**Decision.**
- On a touch device (`pointer: coarse`) that can share files, **Download** of a video opens the system share sheet with the MP4; "Save Video" puts it in Photos, and Instagram can be picked right there too. Cancelling the sheet does nothing.
- The share must come from the tap itself, so a finished server video is fetched as soon as its Download button shows (once per video, kept for the page's life).
- A video made in the browser (0194 fallback) is ready only after a long wait, with no tap left: the share is tried and, if the browser refuses it, the file downloads as before.
- Desktop and phones that cannot share files: unchanged download. Button label unchanged ("Download"): no Figma change.

**Rule.** Videos on phones go through `saveFile` → share sheet; keep the server video fetched before the tap.
