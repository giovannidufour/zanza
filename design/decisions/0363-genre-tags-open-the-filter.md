# 0363 — Genres add up: a genre tag opens the filter, a ticked genre ticks the genres inside it

**Date.** 2026-12-31. **Status.** accepted. **Asked by.** Gio ("i generi devono sommarsi, quindi non vorrei che si nascondessero gli altri generi, ma se li clicco dalla PLP"; on the card: the case parent genre + sub-genre). **Amends.** [0331](0331-seo-foundation.md) (which link opens the genre page), [0296](0296-nested-genres-in-filters.md) (ticking a parent).

**Context.** The filter already added genres up (OR inside the Genre block, [0028](0028-plp-filters.md)). But since 0331 a genre tag on a card or on the PDP opened `/genres/<slug>/`, a page that holds only that genre's records: its column listed only that genre and the genres inside it, so the other genres were gone and could not be added. And with a parent ticked, ticking a genre inside it changed nothing, so it looked like a click that did nothing.

**Decision.**
- Genre tags on cards (every PLP, home, "More for sale") and on the PDP open `/sale/?genre=<name>`, as the shop's own tags open `?tag=`: the whole list, the genre as the link chip (0041), every other genre in the column to add.
- `/genres/<slug>/` stays: sitemap, canonical, the PDP breadcrumb's genre. Artist and label links keep opening their pages.
- Ticking a genre ticks every genre inside it (column and mobile layer); unticking one of them unticks the genres above it and keeps its siblings ticked. Unticking the parent unticks them all.
- The URL, the "Filter (n)" count, the facet row and the chips keep only the top ticked genre (`?genre=Dancehall`, not its children); a URL with a parent ticks its children on load.

**Rule.** Inside the shop a click on a genre filters the full list and never narrows the choice of genres; a ticked genre shows the genres it already contains as ticked.

**Where.** `apps/storefront/pages/shell.js` (`tagLinksOf`), `apps/storefront/scripts/site.js` (`initFilters`: `insideOf`, `aboveOf`, `cascade`, `underTicked`). Figma: no new component or state (a ticked `filter` exists); not redrawn.
