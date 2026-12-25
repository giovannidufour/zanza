# 0272 — Lock screen player: record cover, previous / next sample

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("vorrei che questa preview facesse vedere come immagine il coso del disco… non più 15 meno 15 per muoversi all'interno della traccia, ma per andare alla traccia successiva")

**Context.** On the iPhone lock screen (and Control Center, headphones, car) the shop's player showed ±15 s skip buttons and no useful image. Extends [0015](0015-persistent-player.md).

**Rule.**
- Media Session actions: play, pause, previous track, next track. Seek backward / forward are cleared on purpose so iOS draws the track buttons, not the skip buttons. The actions are registered again on every `play` of the audio element: WebKit reads them once a media element plays.
- Lock screen "previous" behaves as a music app: within the first 3 s it goes to the sample before, otherwise (and always on the first sample of the queue) it restarts the sample.
- Artwork = the record's cover (`data-product-image`), its 800, 400 and 200 px copies (decision 0108), largest first; covers without copies pass their single URL.
- Metadata is rebuilt only when the sample changes, so the artwork is not fetched again on every render.

**Not drawn in Figma.** System UI, nothing to draw.

**Where.** `apps/storefront/scripts/site.js` (player: `mediaSession`, `artwork`, `mediaActions`, `previousOrRestart`).
