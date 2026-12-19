# 0244 — Quiz: follow-up questions for an answer (subtypes)

**Date.** 2026-12-19 · **Status.** replaced by [0245](0245-quiz-learns-from-answers.md) · **Asked by.** Gio, testing the Quiz ("questo è dancehall with rolls, ma come sottotipo lo definirei per il momento stile two-friends, col tipico rimshot sul 3 battito, un po' stile one drop… come farei?") · Figma: BACKEND → `Play` → screen "edit an answer" (Follow-up questions).

**Context.** An answer can be right and still too wide: "Dancehall, with rolls" holds several patterns Gio tells apart by ear (Two Friends: rimshot on the three). Adding each as one more answer to the same question loses the link to its parent and makes the list of rhythms grow without end.

**Rule.** A subtype is never a sibling answer: it is an answer to a follow-up question of its parent answer. The first level of a question stays short; depth goes in follow-ups.

- A question can have `when: { q, in }`: it is asked only after one of those answers to an earlier question. Every other record never sees it. (`skip` of 0241 stays: it is the opposite, for questions most records get.)
- Edit the quiz and the Drawer (0243) → an answer → **Follow-up questions**: the ones it has, and "Add a follow-up question", which makes a new question right after the parent's and opens it. The follow-up question says "Follow-up: asked only after …" with a link back. In the Drawer a follow-up can be removed; the main question still cannot.
- A follow-up's answers are answers like any other: hint, style rules (Two Friends can lean to Roots), Also adds, Merge into, and "Another answer" from the card (0242). They are part of what the answers say a style is (0241).
- Removing an answer removes the follow-up questions asked only after it; removing a question removes its follow-ups; merging an answer moves its follow-ups to the kept one.
- A follow-up made after a record already passed its parent is asked next for the record in hand; records answered before keep their answers and simply have no subtype.

**Where.** `packages/taxonomy/quiz.js` (`next` → `asked`, `addFollowUp`, `followUps`, `mergeOption`; + `test.js`), `apps/admin/admin.js` (`PlayCascade`).
