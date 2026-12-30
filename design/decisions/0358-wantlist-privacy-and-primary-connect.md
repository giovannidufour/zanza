# 0358 — Check your wantlist: what the shop really sees, and a primary Connect button

**Date.** 2026-12-30. **Status.** accepted. **Asked by.** Gio ("rendi chiaro che io non avrò mai accesso e non potrò mai vedere effettivamente la loro want list"; "il pulsante connect discogs fammelo primary… grande come la call to action che c'è in PDP"). **Builds on.** [0152](0152-check-your-wantlist.md), [0131](0131-cookieless-analytics.md)

**What the code guarantees (checked 2026-12-30).**
- The wantlist (which records) is read from api.discogs.com by the visitor's browser and matched there, in memory; it never reaches the shop's server or database.
- The `discogs-oauth` function does receive the visitor's Discogs token (to sign each request) and their Discogs username (in the signed path). It stores nothing and logs nothing; it can only sign `/oauth/identity` and `/users/<name>/wants`.
- Analytics used to send the wantlist size and the number of matches with `wantlist_checked`: removed. On `/wantlist/` analytics now keeps only page views and the bare `wantlist_connect` / `wantlist_checked` / `wantlist_disconnect` events: no clicks, no heatmaps, since what a visitor does with their matches would tell what is on their wantlist.

**Decision.**
- The four steps and the Privacy line say: the wantlist never reaches me, I can't see it or anything else on your Discogs; my server only signs each request and keeps nothing; only you see the matches. They don't claim that it is technically impossible for the server to read it (the token passes through it).
- "Connect Discogs" = Button primary, large, full width of its column (as "Add to bag" on the PDP), same place as before (right column on desktop, under the steps on mobile).

**Rule.** Nothing derived from a visitor's wantlist (counts, matches, clicks on matches) may leave their browser, analytics included.

**Where.** `apps/storefront/pages/plp.js` (WANTLIST_STEPS, WantlistTop), `plp.css` (.wantlist-connect__cta), `scripts/site.js` (initWantlist), `scripts/analytics.js` (before_send), `content/legal/privacy.md`. Figma page Wantlist (2477:3349, 2478:2712).
