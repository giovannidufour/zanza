# 0300 — Which shelf: changing a bound shelf from genre to tag (or back) moves the attribute

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("se trasformo uno shelf da genre a tag, mi muove anche l'attribute? vorrei succedesse").

**Decision.**
- A shelf tied to exactly one genre or tag ([0294](0294-shelves-bound-to-genres.md)) whose "This is a" changes between Genre and Tag turns that genre into a tag (or the tag into a genre) of the same name: every record that has it, on a shelf or not, gets the new one after the ones it has and loses the old one; the old one is deleted. An existing tag / genre of that name is reused.
- Collections that used it follow (`genre_ids` ↔ `tag_ids`); hidden in the shop ([0297](0297-hidden-genres-and-tags.md)) stays hidden; the shelf is tied to the new one. The genres that were inside a genre turned tag lose that parent (the main view puts them under the next genre up).
- To or from Container, and shelves with no tie or several: only the shelf changes, as before.
- No confirmation: the Drawer says what will happen under the select, a toast says what happened, and the reverse change brings it back. No migration (existing tables and RPCs).

**Rule.** The kind of a bound shelf is the kind of its attribute: change one, the other follows.
