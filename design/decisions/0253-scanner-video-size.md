# 0253 — Scanner videos: smaller files

**Date:** 2026-12-23 · **Status:** accepted

**Context.** Gio (2026-12-23): a Scanner video of a ~3 min song weighed 146 MB. The picture is a still label, but the encoder was told to spend 6 Mbit/s with a key frame every 2 s, and the audio was AAC 320 kbit/s. The admin's server videos (0195, ffmpeg CRF 18 stillimage) are a few MB for the same song. Instagram and YouTube re-encode anyway.

**Decision.** Scanner videos (0177, 0251, every format): H.264 1.5 Mbit/s average, a key frame every 10 s, AAC 192 kbit/s stereo (128 mono), as the server's audio. About 35–40 MB for 3 minutes at most, likely less. Videos already made are not made again: untick and tick a format to remake one.

**Rule.** No more than 1.5 Mbit/s for a still-image video; audio 192 kbit/s.
