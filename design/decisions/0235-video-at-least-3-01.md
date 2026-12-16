# 0235 — Record videos (admin and Scanner) last at least 3:01 (never a YouTube Short)

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("fai che i video che generi sono minimo di 3.01 minuti, con silenzio in coda ma immagine presente"). Extends 0180, 0191, 0195. No Figma change (no UI change).

**Context.** YouTube files every square or vertical video of 3:00 or less as a Short (since 2024-10-15), with no opt-out at upload. The admin videos are square (0180) and a sample is usually 30–90 s, so they all became Shorts on the HIGHMUZIK channel.

**Decision.**
- Every video the admin makes (Make video, Make A+B video; server 0195 and browser fallback 0194) lasts **at least 3:01 (181 s)**.
- When the samples together are shorter, the video goes on with **silence** after the last sample, and the **last photo stays on screen** to the end. Longer videos are unchanged.
- Still square 1080, same encoding.

**Rule.** A record video is never shorter than 181 s; padding is silence under the last part's photo, never a new image or a loop of the audio.

**Scanner (same day, Gio "vai").** The Mac app's videos (0177, 0234) follow the same rule: silence after the clip, the label on screen to the end.

**Where.** `.github/scripts/render-video.sh` (`MIN_SECONDS`, last part stretched + `apad`), `apps/admin/admin.js` (`VIDEO_MIN_SECONDS` in `makeVideo`), `apps/scanner/Sources/VideoExport.swift` (`minSeconds`, `withSilence`).
