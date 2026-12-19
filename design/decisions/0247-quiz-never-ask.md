# 0247 — Quiz: "Never ask this one" leaves a record out for good

**Date.** 2026-12-19 · **Status.** accepted · **Asked by.** Gio ("nel quiz vorrei fare un skip forever di determinati dischi") · Figma: BACKEND → `Play` (`play answers` game=quiz question / quiz described: `never ask` in the skip row; games screen: `left out` line).

**Context.** "Skip this one" only moves on: the record comes back in a later round. Some records Gio does not want to describe at all (not reggae, not for the shop), and they kept coming back.

**Rule.** In the Quiz, next to "Skip this one", "Never ask this one" takes the record out of the Quiz and of Groups for good. It is always reversible: "Undo" on the last line right after, and on the games page "n records left out of the Quiz for good." with "Bring them back" (all of them at once). The other games keep only "Skip this one".

- A left-out record counts as done in the Quiz row's progress, is never a described record, and belongs to no group.
- The round recap counts it as "Left out for good".

**Data.** No migration. The record's `play_answers` row (game `quiz`) is `{ "never": true }`, with no `a`: everything that reads described records already asks for `a`.

**Where.** `apps/admin/admin.js` (`Play`: skip row, games page, `playLabel`), `apps/admin/admin.css` (`.admin-play__skips`).
