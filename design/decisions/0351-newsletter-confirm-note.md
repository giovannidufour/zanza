# 0351 — Every signup says the email has to be confirmed

`2026-12-29` · accepted (Gio, thread "Rewrite the site copy": "You'll get an email to confirm. Privacy", "applica ovunque e merge") · amends [0349](0349-one-newsletter-note.md) · Figma: `footer newsletter` (all states), `home newsletter compact`, `newsletter dialog`, `coming soon`

**Context.** With 0349 the dialog note was only "Privacy" and the other notes no longer said that signing up needs a confirmation (own double opt-in, 0103), so the email came as a surprise.
**Decision.** The note under every email field ends with **"You'll get an email to confirm."** before the Privacy link: home, footer, coming soon "Stay tuned. I'll write to you when new records go up. You'll get an email to confirm. Privacy"; newsletter dialog (line in the body) "You'll get an email to confirm. Privacy".
**Rule.** Every newsletter form tells before sending that an email to confirm follows, right before Privacy.
**Where.** `apps/storefront/pages/home.js`, `apps/storefront/pages/shell.js`, `apps/storefront/build.js`, `apps/storefront/build-coming-soon.js`.
