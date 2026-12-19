# 0242 — Play: Discogs link on the card, the docked Player, a new answer while playing

**Date.** 2026-12-19 · **Status.** accepted · **Asked by.** Gio, testing the Quiz ("dammi un link al discogs per ogni disco, e dammi anche il player sticky solito quando faccio play"; "nessuna di queste descrive il ritmo… come faccio ad aggiungere una risposta direttamente mentre gioco?") · Figma: BACKEND → `Play` (`play record` booleans `discogs` + `no discogs`; `play answers` game=quiz question row `another answer`; screen "quiz question · playing"), `player` boolean `actions`.

**Context.** The card of 0240 played a clip with a hidden audio element: no seek, no time, no way to see what is playing once the clip buttons scroll away. To answer what he hears Gio also needs the release page. And the example cascade (0241) will miss answers: leaving the round to add one in Edit the quiz loses the record in hand.

**Rule.** Play uses the same pieces as the rest of the admin, never its own: `DiscogsLink` for the release, the shop's `Player` docked at the bottom as in Edit listing. An answer missing from a quiz question is added from the card and belongs to the cascade from then on.

- **Discogs.** Under the record's line: "On Discogs ↗" (new tab) when the release has a Discogs id, otherwise "No Discogs release on this record."
- **Player.** The first play of a card opens the Player at the bottom (label photo, clip title, record, previous / next through the record's clips, the browser's seek and volume, close). The page keeps clear of it. The clip buttons follow it. As before (0240), if a clip is playing when a card is answered or skipped the next record's first clip starts and the Player stays; if not, it closes. No "Add to bag" / "View" in the admin.
- **Another answer** (Quiz, under the answers of a question): a field + "Add and use it". The answer is saved in the cascade (before "Something else" / "Not sure"), with no hint, no condition and no rules, and is given to the record at once. A name the question already has (any case) uses that answer instead of making a second one. Its rules are set later in Edit the quiz; until then it gives no points to any style.

**Where.** `apps/admin/admin.js` (`Play`), `packages/taxonomy/quiz.js` → `addOption` (+ `test.js`).
