# 0333 — The temporary Shelves preview leaves the shop

**Date.** 2026-12-28 · **Status.** accepted · **Asked by.** Gio ("tutto quello che riguarda la sezione shelves da staging può essere eliminata. Manteniamo il discorso lato admin che mi serve per gestire i tag, ma la nuova home è ora sufficiente. Shelves serviva per testare") · **Closes.** [0269](0269-shelves-shop-preview.md), [0270](0270-shelves-preview-header-tab.md), [0271](0271-menu-nested-shelves.md), [0275](0275-settings-shelves-view.md), [0276](0276-shelves-preview-tag-colour.md), [0277](0277-shelves-preview-mobile-row.md), [0279](0279-shelves-row-all-chip-size.md), [0280](0280-shelves-preview-send-on-hide.md), [0299](0299-hidden-genres-hide-shelves.md)

**Decision.**
- Shop: no `/shelves/` pages, no "Shelves" tab in the header, no "Shelves" / "Browse shelves" in the mobile menu. Removed: `pages/shelves.js`, `content/shelves-preview.json`, the build block, `loadHidden`, the `shelves_preview` template, the page and row styles, `initShelvesRow`, the narrower header search (three tabs fit again at 280).
- Admin: Settings → "Shelves in the shop" and Which shelf → Edit views → "Show this view in the shop" / "Open the shop page" are gone, with the automatic sending of the view.
- Stays: admin → Play → Which shelf as it is (views, kinds, ties to genres and tags, main view, Apply to listings): it is how Gio manages genres and tags. What the shelves decided reaches the shop through genres, tags, nested filters and the home, not through pages of their own.
- Stays in the design system: `Tag` `kind` (0278), `FilterChildren` (0296), `GenreLinks` at 44 (0302), `MenuLayer` `back` (a generic prop, no user now). The level mechanics of the mobile menu (`initMenu`, 0271) are removed with the levels.

**Rule.** Shelves are an admin tool. The shop shows genres, tags and collections, never the shelves themselves.

**Open (design/open.md).** `MenuLayer` `back` without a user; the orphan `site_texts` row `preview.shelves`.

**Asked again.** Gio 2026-12-28: "ti avevo detto di eliminare ogni riferimento agli shelves".
