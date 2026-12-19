# 0243 — Drawer: change a quiz question's answers without leaving the card

**Date.** 2026-12-19 · **Status.** accepted · **Asked by.** Gio, testing the Quiz ("puoi usare un side drawer se pensi sia utile per non uscire dalla vista e modificare le opzioni") · Figma: page `dialog` → `drawer` (device desktop | mobile, TEXT `title`); BACKEND → `Play` → `play answers` game=quiz question (`ask` row with "Edit answers").

**Context.** While answering, Gio sees that an answer is missing, badly named or has the wrong rules. Edit the quiz (0241) is another page: going there drops the record in hand, its clip and the answers given so far. "Another answer" (0242) adds a name, but its rules, hint and merges still lived on the other page.

**Rule.** What is changed *about the thing in hand* opens in a Drawer over it; a place of its own stays a page. The Drawer holds the same editor as the page, never a second one.

- **Drawer** (new DS component). A panel on the right edge, 480 wide and full height; the whole screen on mobile. surface/base, 1px divider/strong on the left, backdrop surface/scrim. Head: title (label/large) + close `icon button`, padding 16, bottom border; body: padding 16, scrolls. A modal native dialog: focus is trapped, Esc, the close button and a click on the backdrop close it, focus goes back to the button that opened it. No footer: what it holds saves by itself or has its own actions.
- **In the Quiz.** Next to the question: "Edit answers" (Button secondary, extra small). The Drawer shows that question as in Edit the quiz: its text, its answers (every one, also those not offered for this record), Add an answer; an answer opens in the same Drawer (text, hint, style rules, Also adds, Offer it only when, Merge into, Move, Remove) with "All the answers" to go back. Left out here: Skip it when, and the question's Move up / down and Remove (they change the round under the card: Edit the quiz page).
- Every change is saved as on the page and the card behind follows at once: closing the Drawer shows the new answers, hints and order. The clip keeps playing.

**Not done.** The Player (0242) stays under the backdrop while the Drawer is open: its controls cannot be reached until the Drawer is closed.

**Where.** `packages/ui/components.js` → `Drawer` (+ `components.css`, `components.d.ts`), `apps/admin/admin.js` (`Play` → `editing`, `PlayCascade` → `embedded`).
