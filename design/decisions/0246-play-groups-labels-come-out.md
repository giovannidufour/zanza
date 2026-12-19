# 0246 — Play: the Quiz only describes; the labels come out of Groups

**Date.** 2026-12-19 · **Status.** accepted · **Replaces** the style step and the learned suggestion of [0245](0245-quiz-learns-from-answers.md). Kinds, "Another answer", "Show all answers" and the editor of 0245 stay. · **Asked by.** Gio ("quello che cerco è identificare le etichette finali, attraverso un processo di raggruppamento e definizione di attributi ai dischi… il punto è anche ragionare su quali siano le etichette Genre finali migliori"); he chose "Attributi + stile facoltativo + Groups" · Figma: BACKEND → `Play` (`play answers` game=quiz style: optional; variant `quiz described` replaces `quiz verdict`; `play verdict` removed; new `play group record`; screens groups / a group).

**Context.** Up to 0245 the Quiz ended by filing the record under a style from a list, and suggested which. That is classification: it assumes the list of styles is right, and the list was Claude's proposal (packages/taxonomy). Gio's question is the opposite one: which Genre labels should exist at all. That can only be answered from the records' attributes.

**Rule.** In Play a label is never picked from a list made in advance: it is a name Gio gives to a group of records that share what he heard. Nothing suggests a style, and the proposal's style names are not offered in the Quiz. A candidate label IS its definition (answers of the questions), so the same definition later says which records carry it.

- **Quiz = describe.** After the last question the record is described and "Save and next" saves it. A working style is a note he may add (free text, one or two): offered only from the names he already used, his earlier notes and his group names, never pre-selected.
- **Groups** (`#play/groups`, a row on the games page and "See the groups" at the end of a Quiz round). The described records grouped by the answers of ONE question, chosen in "Group by" (the rhythm first), biggest first; kinds count under their answer. Exact combinations of every answer are not used: they would give one group per record.
- **A group** (`#play/groups/<key>`): its definition, how many records and what share of the described ones, the working styles noted on them, and its records with their other answers and clips (the docked Player of 0242).
  - **Working name** makes it a candidate label; clearing the name takes it away.
  - **Split by** a second question, or by its kinds, only when he asks: each part is a group of its own (definition = both answers) and can be named.
  - **Open as one group with** a neighbour of the same question: two answers under one label. The records keep their answers (unlike "Merge into" of the editor, which says two answers were the same thing).
- **Measured.** A group or candidate is *thin* under 5 records and *big* over a third of the described records (said only from 15 described records on). Candidates that share records say so: "inside X", "holds X", "shares n with X". The page says how many described records carry no name yet.
- The editor's counts ("On 8 records") now count every described record, with the working styles when there are any.

**Data.** No migration. Candidates = one `play_answers` row, game `quiz_def`, subject `groups`: `{ n, list: [{ id, name, where: { <question id>: [<answer ids>] } }] }` (AND between questions, OR within, an answer matches its kinds). A saved quiz answer is `{ a, styles }`; `suggested` / `agreed` of 0245 are ignored. A candidate naming an answer that no longer exists is dropped when read.

**Not yet.** Applying the candidates to the shop (genres on the releases, home collections): a later step, with Gio's ok, once the names hold.

**Where.** `packages/taxonomy/groups.js` (+ `test.js`), `packages/taxonomy/quiz.js` (`heard` replaces `learn` / `suggest`), `apps/admin/admin.js` (`PlayGroups`, `usePlayDock`, quiz last step), `apps/admin/admin.css`, `apps/admin/build.js`, `apps/admin/index.html`.
