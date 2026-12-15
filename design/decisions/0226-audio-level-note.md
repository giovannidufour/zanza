# 0226 — Audio files say how their volume was processed

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("quando processi un file audio per il discorso del volume, annoti qualcosa… nel file stesso?" → "perfetto fallo").

**Rule.** Every WAV and MP3 the Scanner writes carries an ID3 `TXXX` frame **"HIGHMUZIK level"** with what was done to the volume:
- export (WAV / MP3 320): `+N dB plain gain, peak max -2 dBFS (0157)`;
- shop copy (128 kbps, Push): `web level -11 LUFS, limiter at -2 dBFS (0192); source: …`.

Before boosting, the Scanner reads the note of the source file. A file that already has a note gets **no second +8 dB**: its note is copied as is.

**Existing files.** Files written before 0226 have no note; they get it at their next rewrite. 0224's rule still applies to them (Push from a written file uses web level only).

**Where.** `apps/scanner/Sources/AudioExport.swift` (`Tags.level`, `levelNote(of:)`, `id3()`).
