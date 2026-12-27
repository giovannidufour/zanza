# 0329 · Widescreen 16:9 video

- Status: accepted
- Date: 2026-12-28
- Asked by: Gio ("vorrei anche l'opzione 16:9, stessa logica dei 4:3")

## Decision
A fifth VideoFormat, `16:9` (1920×1080), the same logic as 4:3 ([0327](0327-landscape-4x3-video.md)): the label as tall as the frame (1080 px), centred, the grooves of the side's whole-record scan left and right (black where the scan ends), as long as the clips. Suffix `_16x9`; Rips folders `Video/Videos 16x9`, `Video/Photos 16x9`.

Everywhere the other shapes are: admin Format select (single and A+B, server and browser), Scanner clip slot ticks, Images tab, A+B video. The Images tab previews shrink to 104 px wide so five fit.

## Rule
16:9 is 4:3 made wider: label full height, grooves at the sides, suffix `_16x9`.
