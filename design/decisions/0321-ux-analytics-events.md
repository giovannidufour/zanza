# 0321 — UX analytics: which ways in, which views, which newsletter form

`2026-12-27` · proposed (Gio: "vorrei fare tracking del behaviour, quali sono i pulsanti cliccati … se gli utenti fanno switch tra list view e grid view, e da quale newsletter si registrano di più … dati che mi aiutino a capire come migliorare il sito lato ux ui"; "per farlo avrò bisogno dei cookies?" → no) · Figma: none (no visible UI)

**Context.** 0131 tracks searches, filters, sort, samples, bag and checkout, plus autocapture clicks. Two gaps for UX questions: `newsletter_signup` sent only the path, so the four forms on the home (side box, mobile box, dialog, footer) all read `/`; the grid | list toggle (0313, 0317) had no named event. Autocapture clicks exist but are hard to group into "which entry point".
**Decision.** Still cookieless (0131), so every question is answered within one visit, never across days (no returning visitors, no multi-day paths). New and extended events, names and places only:
- `view_toggled` (area `home` | `plp`, view `grid` | `list`), only when the view really changes.
- `newsletter_started` (form) on the first focus of a form's email field, once per form per page; `newsletter_signup` gets `form`; `newsletter_opened` (from = area of the link, label) when the dialog opens. Form names: `home`, `home_side`, `home_mobile`, `dialog`, `footer`, `other`. Funnel: opened → started → signup, per form.
- `bag_add` gets `from` (`card` = PLP card, `tile` = home / grid tile, `cta` = PDP or offer button, `player`) and `view` (the grid | list in use, '' elsewhere).
- `listing_opened` (listing_id, kind `card` | `tile`, position on the page from 1, view, area): a click on a record from a list.
- `nav_click` (area `header` | `menu` | `footer` | `collections` | `breadcrumbs` | `home_intro` | `player`, label = visible words, to = path) for links outside the page body; `menu_opened` for the mobile menu.
**Rule.** UX events use `areaOf()` / `labelOf()` in `scripts/site.js` for places and words, so the same names come back in every event; never a field's value. A new entry point gets a place in `areaOf()`, not a new event.
**Where.** `apps/storefront/scripts/site.js` (section 7b2, addToBag, view toggles, newsletter dialog, initMenu), `apps/storefront/scripts/newsletter.js`.
