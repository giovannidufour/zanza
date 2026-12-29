# 0356 — Admin Content in four tabs

**Date.** 2026-12-29 · **Status.** accepted · **Asked by.** Gio ("la sezione content è diventata un po' caotica e grossa… puoi usare dei tab… mi fido di te") · **Changes.** [0106](0106-admin-content.md) (the list's three groups)

**Decision.**
- Admin → Content is one page with **Tabs** (count suffix, as Listings / Offers), one panel at a time (Figma page Content → `content tabs`, `Content - desktop`, `Content - mobile`, `Content - desktop, Trade tab`):
  - **Shop**: Home, Contact, Order confirmed (short lines on the shop's pages).
  - **About**: Profile, Store profile.
  - **Pages**: Shipping, Grading, Terms, Privacy.
  - **Trade**: How trading works, Record page and offer (was "Trade: record page and offer"), Trade passwords.
- Grouped by what Gio is editing, not by text length: every trade-only text now sits in one tab, which says once that it is hidden while trade is off (the rows no longer repeat it). The old "Short texts" group mixed trade with checkout and contact.
- The tab is in the address: `#content` = Shop, `#content/about|pages|trade`; an editor's back link goes to its tab ("← Trade"). Mobile: the tabs scroll sideways, as on the other admin pages.

**Rule.** A new Content block goes in the tab of what it is about (`group` in packages/content/content.js = a tab id); trade-only blocks go in Trade.

**Where.** `packages/content/content.js` (GROUPS = the tabs, `group` of each block), `apps/admin/admin.js` (Content, contentTabHref, routes).
