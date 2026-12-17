# 0238 — Label families: a label link shows its parent and sublabels too

**Date.** 2026-12-17 · **Status.** accepted · **Asked by.** Gio ("certe etichette su Discogs hanno una parent label e delle sublabel … cliccando su https://staging.highmuzik.com/sale/?label=xterminator compaiano tra i risultati anche ?label=exterminator"). Example: Discogs label 75345 Exterminator, sublabels XTerminator, Kings & Lions, Vena Recordings.

**Decision.**
- Database (migration 0053): `labels.parent_id` → the parent label, any depth, no loops (`label_parent_loops`). `admin_entity` returns `parent` and `sublabels`; `admin_save_entity` takes `parent_id` (a caller without the key keeps the parent) and rebuilds the shop when it changes. Deleting or merging a label leaves its sublabels without a parent.
- Admin → Attributes → a label: field **Parent label** (EntityField, one chip, no create, optional; the label itself and its sublabels are not offered) under Discogs ID / Slug, and a **Sublabels N** list of links when it has any. Set by hand, as on Discogs.
- Shop: a label's family = every label under the same top label. The PLP's hidden `label` facet gives each record the slugs of its whole family, so `?label=` with any of them lists the family's records; the chip keeps the name of the clicked label. The printed credit on cards and PDP does not change.

**Rule.** A label filter matches the label's whole family (top label and all its sublabels); the family is defined only by `labels.parent_id`, set in admin.

**Where.** `supabase/migrations/20261217000000_label_parents.sql`, `apps/admin/admin.js` (`AttributeForm`), `apps/storefront/data/products.js` (`labelFamilies`, `familiesOf`, `label_ref.family`), `apps/storefront/pages/plp.js` (`HIDDEN_FACETS`).

**Not yet.** Filling the parent from Discogs (`/labels/{id}` → `parent_label`) needs an Edge Function change. Figma: Attributes page → frame "Label - desktop · edit (parent label, sublabels)" (2718:1382).
