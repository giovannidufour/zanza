# 0250 — Play: what was measured from the clip is shown, never answered

**Date.** 2026-12-19 · **Status.** trial · **Asked by.** Gio ("saresti in grado di analizzare tutti i sound clips e definire alcune caratteristiche? tipo se è swingato o no"; "normalmente preferisco i 140 bpm"; "ma dove vedo su admin queste info?") · Figma: BACKEND → `Play` (`play measured` line on the record of the quiz and checklist screens).

**Context.** A pilot measured tempo and swing on the first clip of the 34 described records (first minute, signal analysis outside the admin). The numbers are not checked against Gio's ear yet, and he can only compare them where the clips play.

**Rule.** A measure is a hint next to the record, in the Quiz and in the Checklist, under the clips: "Measured from the clip: 172 BPM (86) · swing 50%, straight". It never ticks or suggests an answer. BPM is read in double time (the 140 zone Gio counts in), the real tempo in brackets. Swing is where the off-beat falls: 50% straight, 67% triplet; under 54% reads "straight", 54 to 62% "light swing", above "triplet swing" (Claude's thresholds). A measure the analysis was unsure of says "not reliable". A record with no measure shows nothing. If the measures do not agree with Gio's ear the line and the row go.

**Data.** No migration. One `play_answers` row, game `quiz_def`, subject `measures`: `{ n, by: { <release id>: { bpm, swing, sure } } }`, written by the analysis, read only by the admin.

**Where.** `apps/admin/admin.js` (`playMeasured`, record body of the Play card).
