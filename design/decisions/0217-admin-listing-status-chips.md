# 0217 — Admin Listings: Grading, Photos and Samples as the Scanner's status chips

`2026-12-08` · accepted (Gio asked for it) · Figma: BACKEND → Scanner → `media status` gets `kind=grading` (some | partial | none, TEXT `grading`); BACKEND → Listings → `listings table row` type=row: cells `grading`, `photos`, `samples` hold a `media status` instance (exposed) in place of their TEXT props (props `grading`, `photos`, `samples` removed; main variants widened to 1376); page `admin` → `listing row` gets boolean `show status` (ON in the main, on in Listings - mobile screens, off elsewhere) with three `media status` chips under `meta`

**Context.** Gio (2026-12-08): in the Scanner the drafts list shows at once, in red / orange / green, which records have audio, grading and images (0144, 0196). He wants the same to jump out in the admin.
**Decision.**
- **One component, `MediaStatus`** (`packages/ui`), the Figma `media status`: kind images (icon-image + count), clips (icon-waveform + count), grading (text), price ("€" + text); state none = surface/alert (red), partial = surface/warning (orange), some = surface/success (green); body/extra small. The text always shows (colour never the only cue, 1.4.1); `note` = what is missing, as tooltip and for screen readers (with `label`, the column name).
- **Listings** (all tabs): the Grading, Photos and Samples cells are chips (desktop table); on mobile the same three chips under the meta of each `ListingRow` (`status` slot).
- **States, from the listing's own data** (the Scanner reads local files, the admin reads the database; same meaning: green only when finished, 0144):
  - Photos: 0 = red · 1 = orange (Label A and Label B needed) · 2+ = green. A Bargain crate copy (0201) is green with 1.
  - Samples: 0 = red · fewer samples than tracks (release lines) = orange · one per track or more = green. A Bargain crate copy without samples shows nothing (no audio by design).
  - Grading: no record grading = red ("–" on drafts, "Unset" on published copies, 0207) · record graded but sleeve not (original sleeve without its condition) = orange · record and sleeve (or generic / no sleeve) = green. Text = the same "VG+ / VG" as before.
- No migration: the query adds only `bargain`, already a column (0201).
**Rule.** A "what does this copy have" status in the admin is a `MediaStatus` chip with the Scanner's three states; green only when the work is finished.
**Open.** Edit listing has no chips (the form already shows every field). The Drafts filter facets Photos / Samples stay with / none.
**Where.** `packages/ui/components.js` (MediaStatus, icons `icon-image`, `icon-waveform`, ListingRow `status`), `components.css`, `components.d.ts`; `apps/admin/admin.js` (`photosStatus`, `samplesStatus`, `gradingStatus`, INFO_COLUMNS), `admin.css`.
