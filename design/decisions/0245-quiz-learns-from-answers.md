# 0245 — Quiz: Gio describes, the system learns. No rules to set up

**Date.** 2026-12-19 · **Status.** accepted · **Replaces** the rules of [0241](0241-play-quiz.md) (points, leans, rules out, Also adds, conditions) and [0244](0244-quiz-follow-up-questions.md) (follow-up questions). 0242 and 0243 stay. · **Asked by.** Gio, after an hour on the live Quiz ("questo sistema è ultra complicato da gestire"; "prenditi tempo per studiarti qualcosa di molto più comprensibile e user friendly perché questo è molto complicato"); he chose "Tu descrivi, il sistema impara" among three directions · Figma: BACKEND → `Play` (`play answers` game=quiz question: `group` + `kinds`, "Show all answers", `a kind of`; `play verdict`; screens edit a question / edit an answer; `play condition` removed).

**Context.** 0241–0244 gave Gio the engine: for every answer, points per style, exclusions, conditions, follow-up questions. To add one rhythm ("Steady digi") he had to decide six fields and asked Claude to fill them in. He was writing an expert system while trying to listen to records. And the rules were work done twice: every time he saves a record he already says which answers go with which style.

**Rule.** In Play, Gio says what he hears and picks the style. He never configures how an answer maps to a style: that is learned from the records he answered, shown in words, and corrected only by answering more records. A new control that asks him to predict the outcome ("this answer means…") does not go in.

- **The style.** After the last question: "From your earlier records: Roots" with the reasons as counts ("Steady digi: Roots on 8 of 10"), or "No suggestion yet". He keeps it, changes it (one or two styles, also a new one) and saves. An answer speaks once it was given to 2 records, with its full weight from 5. It speaks for a style by how much more often its records got that style than records in general, so answers heard everywhere ("1980s", "Drum machine") say little. A second style is suggested when it ends close to the first.
- **Kinds instead of follow-up questions.** A subtype is an answer nested under another answer of the same question, one level ("Two Friends" is a kind of "Dancehall, with rolls"). On the card an answer with kinds takes the whole row and its kinds hang under it: one tap, no extra step. A kind counts for its answer too, and lets its answer speak while it is too new.
- **Another answer** (0242) gets a select: "A new answer" or "A kind of <answer>".
- **No conditions to set.** The answers that do not fit the decade (from the example) step aside behind "Show all answers (n more)". Nothing in the admin edits these conditions any more; new answers are always shown.
- **The editor** (page and Drawer): a question = its text and its answers with what was learned ("On 10 records: Roots 8, Lovers Rock 2"); an answer = name, hint, "A kind of", Merge into, Move, Remove. Removing an answer frees its kinds.
- **What your answers say each style is** (games page): per style, what he heard on at least a third of its records. "Corrected" counts only the records where there was a suggestion and he changed it.

**Data.** No migration. An answer in the questions row is `{ id, label, hint, parent, only }`; `lean` / `adds` of 0241 are ignored. A follow-up question of 0244 is turned into kinds of its answer when the questions are read (`upgrade`), and `moved` remembers it so the answers saved under it are still read. Saved quiz answers keep their shape (`{ a, styles, suggested, agreed }`).

**Cost, said to Gio.** The first records have no suggestion; early suggestions lean on what is common overall. It gets sharper only by answering.

**Where.** `packages/taxonomy/quiz.js` (`offer`, `learn`, `suggest`, `definitions`, `addOption`, `setParent`, `removeOption`, `mergeOption`, `upgrade`; + `test.js`), `apps/admin/admin.js` (`Play` → quiz, `PlayCascade`, `quizHeard`), `apps/admin/admin.css`.
