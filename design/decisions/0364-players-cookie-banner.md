# 0364 — Home: real players on load after a cookie banner

**Date.** 2026-12-31 · **Status.** accepted · **Asked by.** Gio ("Facciamo i player reali e facciamo comparire il cookie banner… sì cookie banner e sì playerino visto immediatamente") · **Changes.** [0355](0355-home-listen-from-admin.md), [0362](0362-listen-youtube-mixcloud.md) (players no longer only on Play); Gio's "no cookies, no banner" rule, for third-party players only (analytics stays cookieless)

**Decision.**
- A **cookie banner** (Figma page dialog → `cookie banner`, device desktop | mobile; DS `CookieBanner`) asks once: "Load players" / "No thanks", same weight, no close button, link to Privacy. The newsletter dialog's box, not modal. Fixed bottom right on desktop (400 wide, 16 from the edges, above the site player); full width minus 8 on phones.
- It shows by itself only on a page with players (the home's Listen) while this browser hasn't answered. **Cookie settings** in the footer's legal row and in the mobile menu reopens it on any page (without JS: Privacy).
- **Yes**: the SoundCloud / YouTube / Mixcloud players replace our cards as the page opens, without autoplay, on this and every later visit (answer in localStorage `hm-consent-players`). Only the cards on screen load (Listen exists twice: desktop side, mobile end).
- **No** or no answer: the cards stay; Play on a card loads that one player (consent by that click), as in 0355. Taking back a yes reloads the page so the players go.
- German law (TTDSG §25, GDPR): nothing from the platforms may load before the yes, so the very first visit shows the cards until the visitor answers.
- Privacy says it.

**Rule.** Third-party content that sets cookies loads only after the banner's yes (or the visitor's own Play on it); a new kind of embed is named in the banner text and in Privacy.

**Where.** `packages/ui` CookieBanner, `apps/storefront/pages/shell.js` (SiteCookieBanner, Cookie settings link), `build.js` (after the footer), `scripts/site.js` (consent, loadPlayer, banner), `base.css`, `content/legal/privacy.md`.
