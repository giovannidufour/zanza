# 0303 — EntityField: a short closed list opens in full on focus (`showAll`)

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("quando faccio focus sul field mi compare la lista completa di opzioni", on "Add a genre or a tag" of admin → Collections → Genres and tags on the home, [0302](0302-home-links-list-and-size.md))

**Decision.**
- `EntityField` gets `showAll` (default false). With it, focus or a click opens the menu with every option not chosen yet, in the order of `options`; typing narrows it with no cap of 8; the menu scrolls (max height 288, as before) and the arrows keep the active option in view. Escape closes it.
- Used by "Add a genre or a tag" only. Every other entity field (artists, labels, genres of a listing…) keeps opening while typing: those lists are long or accept new names.

**Rule.** A field that picks from a short closed list (no Create) shows the whole list on focus. A field over a long or open list opens while typing.

**Open (design/open.md).** The open-on-focus menu is not drawn in Figma (same `entity option` rows, only more of them).
