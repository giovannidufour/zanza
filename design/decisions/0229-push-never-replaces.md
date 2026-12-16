# 0229 — Scanner Push never replaces what the admin has

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("contenuti che già ci sono non devono mai sostituirsi by default, solo informazione e contenuti nuovi. non serve popup").

**Rule.** Push (row button) and Push all send only what the admin does not have yet: photos for empty positions, clips for lines without a sample (scanner-push mode `fill`). Nothing is asked: the "Replace … in the admin?" questions of 0142 and 0165 are gone. Files kept as they are in the admin are not even uploaded; the result says "N kept as in the admin". Whole-record originals keep their own rule (only what is not online yet).

**Replace on purpose.** Right-click a row → *Push and Replace Admin Files*: the Scanner's files take the place of the admin's for the positions and lines it has (mode `replace`), still without a question.

**Supersedes.** 0142's "ask each time before replacing" and 0165's batch question (Figma `push · replace confirm` 2458:28040 and `push all · replace confirm` 2519:7935 are no longer used).

**Where.** `apps/scanner/Sources/AppModel.swift` (`push(_:replace:)`, `pushAll`), `AdminPanel.swift` and `ArchiveViews.swift` (row context menu).
