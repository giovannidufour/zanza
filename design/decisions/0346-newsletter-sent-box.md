# 0346 — Newsletter "sent" answer in a support-1 box, body/medium

`2026-12-28` · accepted (Gio, on the coming soon page: "fammelo con testo più grosso e in un box color support-1") · Figma: page `footer` → `footer newsletter` state=sent → `status box`

**Context.** After signing up, "Almost done: we sent a link to … Click it to confirm." was plain body/small, easy to miss next to the note.
**Decision.** In state=sent the status sits in `status box`: fill surface/support-1, padding medium-small on desktop and small on mobile (Gio: "più padding su desktop"), text body/medium, text-strong (~13:1 on support-1). It is the `footer newsletter` component, so the shop footer, home and dialog forms get it too, not only the coming soon page. The error answer ("Enter a valid email address.") stays plain body/small.
**Rule.** Only the success answer of a newsletter form gets the support-1 box; errors don't.
**Where.** `apps/storefront/scripts/newsletter.js` (show(…, 'sent') sets data-kind + body-medium), `packages/ui/components.css` (.hm-footer-newsletter__status[data-kind="sent"]).
