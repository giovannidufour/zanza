# 0349 — One newsletter note, in Gio's voice, everywhere

`2026-12-29` · accepted (Gio, thread "Rewrite the site copy": benchmark → his own line "Stay tuned! I'll write you when something is added in here" → tightened version 2, "applica ovunque") · amends [0120](0120-home-v2.md), [0121](0121-newsletter-dialog-and-gallery-peek.md), [0332](0332-coming-soon-illustration.md) · Figma: `home newsletter`, `home newsletter compact`, `footer`, `newsletter dialog`, `coming soon`

**Context.** The note under the email field said the same thing in four voices: home "Get them in your inbox as they're listed." ("them" had no antecedent under the compact title "Newsletter"), footer "New records in your inbox. You confirm … and can leave anytime.", dialog body "Get them …" + note "You confirm …", coming soon "New records as they're listed. Leave anytime.". The copy should read as one person writing to another: not jokey, not corporate.
**Decision.**
- Every newsletter signup (home box and compact box, footer, newsletter dialog body, coming soon) says **"Stay tuned. I'll write to you when new records go up."** followed by the Privacy link.
- The newsletter dialog's own note keeps only the Privacy link (the body already carries the line). How to confirm and leave is said after sending (the form answers in place, 0103) and in every email.
**Rule.** One newsletter line for the whole site, first person; change it in all places at once (the `NewsletterDialog` default body included).
**Where.** `apps/storefront/pages/home.js`, `apps/storefront/pages/shell.js` (SiteFooter), `apps/storefront/build.js` (newsletter dialog), `apps/storefront/build-coming-soon.js`, `packages/ui/components.js` + `components.d.ts` (NewsletterDialog body default).
