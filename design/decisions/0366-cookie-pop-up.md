# 0366 — Cookie pop-up: modal, centered, on the scrim (a try)

**Date.** 2026-12-31 · **Status.** try · **Asked by.** Gio ("una prova con un bel pop-up centrato nella pagina e il fondo traslucido, in modo tale che l'utente non possa navigare il sito senza prendere una decisione… alla prima visita… così possiamo mostrare i player embeddati") · **Changes.** [0365](0365-generic-cookie-banner.md) (the bar becomes a pop-up; text, consent and Play behaviour stay)

**Decision.**
- Figma dialog → `cookie banner` gains `layout` = bar | dialog; layout=dialog = the newsletter dialog's box (400 desktop, 374 phones, padding 16, full 1px border), on surface/scrim. Screens "Home - desktop, cookie pop-up" and "Home - mobile, cookie pop-up".
- Code: `CookieBanner layout="dialog"` = a native `<dialog>` opened with showModal() on the first page load of a browser with no answer, so the rest of the site can't be used until Accept or Reject. Escape doesn't close it. Focus goes to the box (not Accept, no nudging).
- Accept: the players show at once (already the case since 0364). Reject: the cards; Play reopens the pop-up with the player's text (0365). Cookie settings reopens it.
- Exception: the Privacy page doesn't open it by itself, since the pop-up links there.
- One switch back to the bar: `COOKIE_LAYOUT` in `apps/storefront/pages/shell.js`.

**Rule.** The cookie question blocks the site until answered, with Accept and Reject of the same weight and the Privacy page always readable.

**Where.** `packages/ui` CookieBanner (layout), `apps/storefront/pages/shell.js` (COOKIE_LAYOUT), `scripts/site.js` (showModal, Escape, Privacy), `base.css`.
