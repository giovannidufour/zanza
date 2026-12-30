# 0359 — Collections: browse every record, and rules that add up

**Date.** 2026-12-30. **Status.** accepted. **Asked by.** Gio ("vorrei poter vedere la lista di dischi anche senza digitare niente… un modo visivo per avere la lista completa dei dischi e facilmente aggiungerli alla collection"; "vorrei che le regole fossero additive, non sottrattive"). **Amends.** [0174](0174-curated-collections.md) (AND between rules), [0283](0283-collection-records-by-hand.md) (records by hand only from a typed field). **Pattern from.** [0168](0168-attribute-records-checklist.md)

**Context.** Adding a record by hand meant typing its exact name or SKU in "Records added by hand". And rules combined with AND: adding a genre to a tag rule took records out instead of adding them.

**Decision.**
- **Records column, two tabs:** `In the collection N` (what is in now, as before) and `All records N` (every copy the shop can show: sale, available / reserved / sold, in Gio's shop order). A new or empty collection opens on All records, one with rules or records on In the collection. One search field filters the open tab by name or SKU.
- **Every row has a checkbox** (ListingRow `select`, as the genre / tag checklist 0168): ticked = in the collection. Ticking adds the record by hand (its release: every copy ticks together); unticking a record added by hand takes it out. A record that a rule takes in stays ticked: unticking it shows a toast "matches the rules: change the rules to take it out" (no disabled style exists for the checkbox, so none is invented). Meta says why a record is in: `Added by hand` or `Matches the rules`.
- Ticks are part of the form, saved with **Save** like the rules (unlike 0168, which saves on each tick: here the whole collection is one form).
- "Records added by hand" keeps its chips and opens the full list on focus (`EntityField showAll`, 0303).
- **Rules add up:** a record is in when it matches any year / decade, any genre or any tag filled in, or was added by hand. Adding a rule only ever adds records. Same function for the shop build and the admin (`packages/collections` → `matches`). On 2026-12-30 no live collection mixed two kinds of rule, so no collection changed.

**Rule.** A collection is a union: rules and hand-picked records only add. Picking records happens in a browsable list with checkboxes, never only by typing a name.

**Figma.** BACKEND → Collections › Collection - desktop, edit (2528:40927): `records tabs` (2968:63865, `tab` instances with suffix), `listing row` with `select` on, new help texts. The "Records added by hand" field is not drawn there (as before).

**Where.** `packages/collections/collections.js` (`matches`), `apps/admin/admin.js` (`CollectionForm`).
