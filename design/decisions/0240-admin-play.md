# 0240 — Admin → Play: the taxonomy questions as short rounds on the phone

**Date.** 2026-12-19 · **Status.** accepted · **Asked by.** Gio ("vorrei una versione mobile gamificata… nei tempi morti… ma non forzare l'aspetto gioco"; then "portiamolo in admin così ci sono i clip" and "mi dai anche una preview della label") · migration 0054 · Figma: BACKEND → `Play` (components `play photos`, `play round head`, `play record`, `play last answer`, `play answers` (game), `play pair`, `play round done`, `play game row`; mobile screens for the games list, each game and round done; no desktop screen, same column at max 560).

**Context.** The shop has 36 genres and 10 tags for about 130 records; many genres came from Discogs and were never chosen by hand. Before the words are cleaned up and the home shelves are redone, Gio needs to answer, record by record, what he would call each one. He wants to do it in spare minutes, on the phone, listening to the clip.

**Rule.** Play asks, it never edits. An answer is saved in `public.play_answers` and changes no genre, tag, year or shop page; applying the answers to the catalogue is a separate step Gio asks for. The page is work in the shape of short rounds: no points, no streaks, no badges. The only counter is the work left.

**The page** (`#play`, nav after Collections).
- The games, each a row with what is left: **Which shelf** (one style per record), **Which decade** (records with no year), **Same or different** (pairs of look-alike words), **Your picks** (Gio's own flags, any number).
- A round = up to 10 cards (`#play/<game>`). A card: the label photos (the record's first two photos), name, label · year · format · country, the genres and tags it has today, one play button per clip, the question, the answers as large secondary Buttons two per row, "Skip this one".
- Clips: the shop's 128 kbps copies through one `<audio>`. If a clip is playing when the answer is given, the next record's first clip starts by itself; if nothing is playing, the next card is silent.
- After an answer a line says what was answered and what the record said before, with **Undo** (the row is deleted, or the earlier answer is put back).
- Which shelf also takes a style that is not in the list ("Another style"); from then on it is one of the buttons.
- Round done: the answers counted, how many matched what the record already said, what is left, "Another 10" or "Back to the games".
- Records are releases: copies of the same release are one card. Archived copies are left out; drafts and the Personal collection are in.

**Vocabulary.** `packages/taxonomy/taxonomy.js`: what each of today's genres and tags is taken for (style, sound, form, pick, just the decade, nothing), the names offered as answers and the pairs. It is a proposal to start from, not the shop's taxonomy.

**Where.** `supabase/migrations/20261219000000_play_answers.sql`, `packages/taxonomy/` (`taxonomy.js`, `test.js`), `apps/admin/admin.js` (`Play`), `apps/admin/admin.css` (`.admin-play`), `apps/admin/build.js` + `index.html` (taxonomy.js).
