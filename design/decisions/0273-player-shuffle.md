# 0273 — Player: shuffle button after Play all

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("vorrei che questo pulsantino shuffle comparisse nel player di fianco ai controlli e comparisse solo nel momento in cui l'utente ha cliccato su play all")

**Context.** "Play all" (home shelves, shelves preview) queues every sample of a section in page order. Extends [0015](0015-persistent-player.md) and [0272](0272-lock-screen-player.md).

**Rule.**
- The player has a shuffle IconButton right after Next. It is hidden by default and shows only while the queue comes from "Play all"; playing a record's own samples hides it and turns shuffle off.
- Shuffle on: the sample playing stays where it is and the rest of the Play all queue follows in random order. Off: back to page order, from the sample playing. A new Play all while shuffle is on starts shuffled.
- Previous / next, the end of a sample and the lock screen (0272) follow the queue as it is, so they follow the shuffled order.
- On = `aria-pressed="true"`, drawn with the pressed tint (`action/floating/*/pressed`) while it is on.
- The desktop controls column is `minmax(136px, auto)`: 136 as in Figma, wider only while shuffle shows.

**TEMPORARY.** The icon `icon-shuffle` is drawn in code (two crossing arrows, 1 px strokes) until Gio draws it in Figma; then its entry in `ICONS` is replaced with the Figma geometry. The on state is not in Figma either (design/open.md).

**Where.** `packages/ui/components.js` (ICONS `icon-shuffle`, PlayerControls), `components.css`, `components.d.ts`, `apps/storefront/scripts/site.js` (player: `toggleShuffle`, `shuffledFrom`).
