# 0221 — Personal collection records are listings of section `personal`

`2026-12-15` · accepted (Gio chose "Listing con sezione Personal"; "vedi tu come gestire admin e app") · amends 0220 (Personal collection part) · Figma: BACKEND → `Crate photo` → "Personal collection - list" (made from Listings - mobile · selection: `listings filter` boolean `tabs` off, `bulk bar` booleans `action 3` / `action 4` off) and "Personal collection - record (Edit record)" (made from Create listing - mobile: `price fields` boolean `sale fields` off); new booleans ON in their main components; notes frame paragraph 0221

**Context.** The Personal collection of 0220 was a separate table (`collection_records`) with a few plain fields. Gio wants his records catalogued as complete objects: tracks, Discogs data, audio files with the same treatment as the shop samples, photos, and bulk actions on the list. He also wants to add audio from the desktop app (Scanner). Building that on a second model would duplicate Discogs, tracks, samples, bulk actions and the Scanner push.
**Decision.**
- **Model** (migration 0051): a personal record is a listing with `section = 'personal'`. It has the same release, lines (tracks), artists, label, genres and tags, samples, photos (`photo_keys`), Full photos (`original_keys`), Paid (0206) and SKU as a shop copy.
- **Never public.** A personal record is always a draft (or archived). Check `personal_never_public` stops every publish path (Edit, bulk Publish, admin_set_status). The shop reads no drafts (`listings_read`), and drafts do not ask for a rebuild. `bargain` only for `sale`.
- **The 0050 rows** move to listings: release with format, label, cat no and year; line 1 with artist and title ("Untitled record" when empty). All their photos go to `original_keys`, and the list thumbnail uses the first one. `collection_records` is dropped and `admin_media_to_purge` returns to its 0045 version.
- **Admin → Personal collection** (`#personal`) is the Listings page on section `personal`:
  - no status tabs, no shop order, no Status, Section or Price columns
  - search, select and chips as Listings
  - head button **Create record** (`#new-personal`)
  - bulk actions **Move to Bargain crate** (section `sale` + bargain, still a draft; toast with Undo) and **Delete** (as 0025, asks first)
- **Edit record** = the listing form with `personal`:
  - title "Create record" / "Edit record"; Back → Personal collection; Jump to lists the personal records
  - status block "Personal collection · … · SKU … · Never for sale"
  - Price section shows only **Paid**; no Change status and no shop Preview, a line says it is never in the shop instead
  - buttons **Save** and **Save and new**
  - the Full photos show under Images (tap = full size)
- Samples are uploaded as on a listing, with the same web level (0192) and the WAV/MP3 +8 dB (0157).
- **Take photos → Personal** makes the same draft as Bargain crate (Label → photos, Full → `original_keys`, chosen format) in section `personal`, titled "Untitled record".
- **Scanner.** It lists every draft (`scan-targets`), so personal records appear there. Scans, clips and Push to admin work as for a shop draft, with no Edge Function change. Their files are named after the SKU, as shop records are.
- The shop-only admin lists leave personal records out: Listings, Jump to, Collections, Dashboard.
**Rule.** One record model for shop and archive. The section says where a record belongs, and section `personal` can never be published, sold or shown in the shop.
**Open.**
1. Scanner Archive mode (Rips, 0218) still keeps its own `archive.json`. Next step: read the personal records from the admin, so rips (Rips names, ID3, ~/Desktop/Rips) and the admin catalogue are one list.
2. Desktop Personal collection pages are not drawn in Figma; they reuse the Listings table and the listing form.
**Where.** `supabase/migrations/20261215100000_personal_listings.sql` (0051); `apps/admin/admin.js` (`Listings` with `personal`, `ListingForm`, `ListingJump`, `BargainCapture`, routes).
