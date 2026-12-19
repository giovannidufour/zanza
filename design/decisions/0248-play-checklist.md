# 0248 — Play → Checklist: every question on one page, as checkboxes

**Date.** 2026-12-19 · **Status.** accepted, to try next to the Quiz · **Asked by.** Gio ("un tipo di vista in cui un disco alla volta, sulla destra una serie di checkboxes, con logiche simili a quelle che usiamo nel quiz, con possibilità di aggiungere e fare merge… in modo tale che non ci siano troppe dipendenze e che io possa associare cose senza troppo pensare, e poi analizzare alla fine i risultati") · Figma: BACKEND → `Play` (`play checklist question`, screen "Play - desktop · checklist", row in the games screen).

**Context.** The Quiz asks one question at a time, one answer each, and some answers step aside by decade. Gio wants to try the opposite in parallel: see everything, tick what fits, think later.

**Rule.** The Checklist is another way to fill the same description as the Quiz, never a second set of data: same questions, same answers, same row per record. It adds no dependency: every question and every answer is always shown, nothing is required, and a question takes any number of answers.

- **Page.** One record at a time: the record (photos, name, Discogs, clips with the docked Player) on the left, the questions on the right, one column on phones. Each question: its answers as checkboxes in two columns, kinds indented under their answer, "Another answer" + "Add" (added to the question and ticked), "Edit answers" opening the Drawer of 0243 (rename, A kind of, Merge into, Remove).
- A question with no answers stays on the page ("No answer yet. Add the first one."), so a list can be emptied and rebuilt one answer at a time while listening (Gio, 2026-12-19). The Quiz still skips such a question.
- The decade is ticked from the record's year. "Save and next" needs one tick. "Skip this one", "Never ask this one" (0247) and Undo as in the Quiz. No working style here.
- **One pool.** A record described in the Checklist is done in the Quiz and the other way round; both rows of the games page show the same progress.
- **Several answers.** With two answers to one question the record sits in both groups of Play → Groups (the groups of a question can then add up to more than the records; "with no answer" still counts records). Joined groups count a record once.

**Data.** No migration. A saved answer is `{ a: { <question id>: <answer id> | [<answer ids>] }, styles }`: a list only when several are ticked. `quiz.js` (`given`) and `groups.js` read both.

**Where.** `apps/admin/admin.js` (`Play`: game `sheet`, `playStore`), `apps/admin/admin.css` (`.admin-play__sheet…`), `packages/taxonomy/quiz.js`, `groups.js`, `test.js`.
