# 0241 — Play → Quiz: what Gio hears gives the style, with a cascade he edits himself

**Date.** 2026-12-19 · **Status.** accepted; its rules (points, conditions, the verdict) replaced by [0245](0245-quiz-learns-from-answers.md) · **Asked by.** Gio ("un approccio tipo quiz, che faccia delle domande per definire il o i generi… di che decade è? … drum machine o classica? … stepper? one drop? dancehall con le rullate? dancehall juggling? di che cosa parlano i contenuti?"; "dovrei costruire io le cascate di domande, e posso solo capirlo usandolo"; "si potrebbe fare ugualmente sul admin? così posso avere il discorso audio samples"; "con regole che io possa aggiornare, mergiare e modificare") · migration 0055 · Figma: BACKEND → `Play` (components `play option`, `play trail`, `play verdict`, `play condition`, `play answers` game=quiz question | quiz verdict; mobile screens quiz question, quiz verdict, edit the quiz, edit a question, edit an answer).

**Context.** "Which shelf" (0240) asks for the style in one tap: fast, but it does not say *why* a record is Roots or Dancehall. Gio wants the opposite path: answer what he hears (decade, drums, rhythm, voice, lyrics) and let the style follow, so that every style ends up with a definition. He does not know the right questions yet; he finds them by using the quiz, so the questions cannot be fixed in code.

**Rule.** The cascade is Gio's data, never code: questions, answers, when a question is skipped, when an answer is offered and what each answer says about a style are edited in the admin and saved at once. The code ships an example to start from (`defaultQuiz`, his own questions) and the logic that runs any cascade. Like the rest of Play (0240), the Quiz asks and never edits the shop.

**The Quiz** (`#play/quiz`, first game of Play).
- The card of 0240 (label photos, record, clips). Questions come one at a time, top to bottom; the answers given so far stay on the card as tags, with "Back one question".
- The decade answers itself when the record has a year.
- After the last question, the verdict: the style or two styles that follow from the answers, with the answers that led there. Gio keeps it or changes it (one or two styles) and saves. Undo and Skip as in 0240.
- Round done says how many verdicts he kept as suggested. Where he changed it, a rule is wrong or a question is missing.
- The games page shows "What your answers say each style is": per style, the commonest combinations of answers and how many he corrected.

**The verdict.** An answer *leans* to a style (2 points), *strongly* (4) or *rules it out*. The style with most points wins; a ruled-out style is removed; a second style is kept when it has at least 4 points and ends within 2 of the first. An answer can also *add* a sound or a form (Digi, Instrumental). Deliberately simple: no rule on a combination of answers. If Gio needs one, it is a new decision.

**Edit the quiz** (`#play/cascade`), one place per level, like the rest of the admin:
- the questions (ListingRows) · Add a question · Start again from the example (asks twice) · Try it on a record;
- a question (`/<question>`): its text, "Skip it when" an earlier question has one of the ticked answers, its answers (ListingRows with their rules in words), Add an answer, Move up / down, Remove;
- an answer (`/<question>/<answer>`): text, hint, a Button per style, one per row, that a tap takes through nothing → leans → strongly → rules out (the state is the Button's suffix; strongly = primary), "Also adds", "Offer it only when", Move up / down, Remove, and **Merge into** another answer of the same question: the rules add up (the kept answer wins where both speak of a style), conditions that named the merged answer name the kept one, and the records answered with it move over.

**Data.** `play_answers` (0054) takes two more games (migration 0055): `quiz` (subject = release id, answer = `{a, styles, suggested, agreed, adds}`) and `quiz_def` (one row, subject `cascade`, answer = the cascade). Removing an answer or a question leaves the saved quiz answers as they are.

**Where.** `packages/taxonomy/quiz.js` (+ `test.js`), `supabase/migrations/20261219100000_play_quiz.sql`, `apps/admin/admin.js` (`Play` → quiz, `PlayCascade`, `quizDefinitions`), `apps/admin/admin.css`, `apps/admin/build.js` + `index.html` (quiz.js). First tried as a game of the artifact "Record taxonomy workbench" (no audio there).
