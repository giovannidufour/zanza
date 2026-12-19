# 0249 — Play: a described record can come back to be redone

**Date.** 2026-12-19 · **Status.** accepted · **Asked by.** Gio, moving the rhythm to the Checklist ("resettami tutti gli how drums play… li aggiungo io man mano"; "anche tutte le cose precedentemente associate inerenti alla batteria su determinati dischi, svuota tutto così li rifaccio con nuovo approccio") · Figma: BACKEND → `Play` (`play round head` step text "… · to redo"; no new layer).

**Context.** Gio emptied the answers of "How do the drums play?" to rebuild them one at a time as attributes that combine. The 35 records he had described kept a rhythm that no longer exists, and a described record never comes back in the Quiz or the Checklist.

**Rule.** When answers are taken away from described records, the records are not deleted: the rest of their description stays, and the row is marked `redo`. A record to redo comes back first in the Quiz and in the Checklist with what it still has filled in (the Checklist ticks it, the Quiz asks only the questions left), and the round head says "to redo". Saving it clears the mark.

**Data.** No migration. `play_answers` row, game `quiz`: `{ a, styles, redo: true }`. Before a bulk change like this one the rows are copied to a `quiz_def` row (`backup-<date>`), which nothing in the admin reads.

**Where.** `apps/admin/admin.js` (`playPool`, quiz and checklist drafts, round head).
