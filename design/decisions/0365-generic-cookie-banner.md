# 0365 — A generic cookie banner, a bar across the window; Play without consent asks again

**Date.** 2026-12-31 · **Status.** accepted · **Asked by.** Gio ("come un tipico banner cookies… full page e più arioso… manteniamo il minimo possibile"; "un banner cookie generico… posso coprire altre eventuali cose"; "quando l'utente fa play… deve ricomparire la finestra dei cookies") · **Changes.** [0364](0364-players-cookie-banner.md) (look, texts, where it shows, Play without consent)

**Decision.**
- **Generic**: title "Cookies", Accept / Reject (same weight), body names what sets cookies today (the home's players). One answer for the whole site (localStorage `hm-consent`; 0364's `hm-consent-players` is read once and replaced). Something new that needs cookies joins this banner and Privacy.
- **Look** (Figma dialog → `cookie banner`, device desktop | mobile): a bar across the bottom of the window, surface/base, 1px border/divider/strong on top only, padding 32 × 16; desktop = text left, buttons right (416); phones = stacked, padding 24 × 16. Above the site player when it is open. Not modal.
- **Where**: on every page while this browser hasn't answered (not only the home). Cookie settings (footer, menu) reopens it.
- **Play without consent** (no answer, or Reject): the card stays; Play opens the banner with "SoundCloud's player sets cookies… so it only plays if you accept cookies." (the card's platform). Accept = consent remembered, the players load and that one starts. Reject = the card stays, the banner's text goes back to the generic one.
- Card note: "SoundCloud's player needs cookies."
- Analytics is still cookieless (0131) and outside the banner.

**Rule.** One cookie banner for the whole site; every feature that needs cookies waits for its Accept and, when the visitor asks for it without consent, reopens the banner saying what needs it.

**Where.** `packages/ui` CookieBanner + ListenCard note, `apps/storefront/pages/shell.js`, `scripts/site.js`, `base.css`, `content/legal/privacy.md`.
