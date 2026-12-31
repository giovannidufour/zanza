# 0368 — Privacy: a Cookie settings button

**Date.** 2026-12-31 · **Status.** accepted · **Asked by.** Gio ("nella pagina privacy avere un pulsante revoke cookies… che rifaccia comparire di nuovo il pop-up")

**Decision.** The shop's Privacy page always ends with a secondary Button "Cookie settings" under the sections (Figma Legal → "Legal - desktop / mobile, Privacy", button layout hug). It reopens the cookie pop-up (0366), where Reject takes a yes back (the page reloads if players were on it). It is added by the page, not by the text, so it stays when Privacy is saved from admin. Not on the coming-soon site (no banner there). Same label as the footer link.

**Rule.** Taking back cookie consent is one click from Privacy and from the footer.

**Where.** `apps/storefront/pages/legal.js`.
