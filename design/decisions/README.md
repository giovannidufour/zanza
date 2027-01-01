# Design decisions

One file per decision, numbered, append-only. This is the record of **why** the system is the way it is; the code and Figma show **what** it is.

- **Never rewrite** an accepted decision. To change it, add a new one and mark the old `superseded by NNNN`.
- **Rule** is the line that gets applied to new components and pages. Write it as an instruction.
- No token values in a decision: name the tokens, the values live in `tokens.json`.
- Open questions and parked gaps are not decisions: they live in [`../open.md`](../open.md) until they are decided.

## Template

```md
# NNNN — Title

`YYYY-MM-DD` · accepted | superseded by NNNN · Figma: <node or —>

**Context.** What forced the choice (one or two sentences).
**Decision.** What was chosen.
**Rule.** The instruction to apply from now on.
**Where.** Files / components that implement it.
```

## Index

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-figma-decides.md) | Figma decides; code never invents visuals | accepted |
| [0002](0002-token-naming-and-tiers.md) | Token naming and three tiers | accepted |
| [0003](0003-type-styles-are-classes.md) | Text styles are classes that carry the sizes | accepted |
| [0004](0004-one-breakpoint-in-tokens.md) | One breakpoint, defined only in tokens.json | accepted |
| [0005](0005-border-pattern-carries-state.md) | The border pattern carries the interaction state | accepted |
| [0006](0006-figma-strokes-are-inside.md) | Figma strokes are inside: padding minus border | superseded by 0014 |
| [0007](0007-floating-actions-foreground-background.md) | Chromeless controls: floating foreground + background | accepted |
| [0008](0008-building-blocks-stay-internal.md) | `_` building blocks stay internal; nested props become flat props | accepted |
| [0009](0009-interaction-state-from-pseudo-classes.md) | Interaction states come from pseudo-classes; `state` is doc-only | accepted |
| [0010](0010-sticky-header-is-site-behaviour.md) | Sticky header is site behaviour, not a component prop | accepted |
| [0011](0011-mobile-gallery-bleed.md) | Mobile gallery bleeds into the page margins | accepted |
| [0012](0012-layout-mirrors-figma-grid.md) | Layout is CSS grid mirroring Figma grid auto layout | accepted |
| [0013](0013-docs-structure.md) | Docs: decision log, one backlog, API generated | accepted |
| [0014](0014-strokes-included-in-layout.md) | Strokes included in layout: CSS border + full Figma padding | accepted |
| [0015](0015-persistent-player.md) | Persistent player: native audio + soft navigation | accepted |
| [0016](0016-one-markup-blocks-placed-by-grid.md) | One markup per component; blocks moved between variants are placed by CSS grid | accepted |
| [0017](0017-figma-modes-are-themes.md) | Figma modes are themes on `[data-theme]` (frontend, backend) | accepted |
| [0018](0018-form-fields-map-to-the-platform.md) | Form fields: Figma states map to native state; props go to the control | accepted |
| [0019](0019-entity-suggestions-are-native.md) | Artist and label suggestions use the native datalist | superseded by 0020 |
| [0020](0020-entity-fields-are-chip-inputs.md) | Entity fields are chip inputs (the `input` with chips) | accepted |
| [0021](0021-sample-title-defaults-to-line-title.md) | The sample title defaults to its line title | accepted |
| [0022](0022-one-sample-per-line.md) | One sample per line | accepted |
| [0023](0023-surface-accent-and-opaque-base.md) | `surface/accent` is the page; `surface/base` is opaque white | accepted |
| [0024](0024-delete-drafts-archive-the-rest.md) | Delete drafts, archive the rest; bulk actions act where allowed | partly superseded by 0025 |
| [0025](0025-every-bulk-action-confirms-delete-any.md) | Every bulk action asks first; any listing can be deleted | accepted |
| [0026](0026-admin-blocks-are-components-layout-stays-frames.md) | Admin blocks are components; layout stays frames | accepted |
| [0027](0027-first-line-is-four-plus-four.md) | Line 1 is 4 + 4 columns, lines 2+ are 3 + 4 | accepted |
| [0028](0028-plp-filters.md) | PLP filters: facets from the data, plain text, OR inside / AND between | accepted |
| [0029](0029-counts-are-suffixes.md) | A count next to a label is the component's suffix | accepted |
| [0030](0030-admin-shop-preview.md) | The admin shows a live shop preview, built from the shop's components | accepted |
| [0031](0031-subgenres-and-tags.md) | Subgenres (Discogs styles) and tags (the shop's own) are separate | accepted · names changed by 0048 |
| [0032](0032-create-page-on-surface-base.md) | The create / edit page is on `surface/base` | accepted |
| [0033](0033-pdp-gallery-scrolls-on-its-own.md) | PDP desktop gallery: images stacked, the column scrolls on its own | partly superseded by 0036 (not sticky) |
| [0034](0034-attributes-page.md) | Attributes: one admin page for artists, labels, subgenres and tags; removing a used one goes through Replace with | accepted |
| [0035](0035-media-graded-per-side.md) | The record is graded per side: `VG+ / VG`, side B optional | accepted |
| [0036](0036-pdp-gallery-moves-with-the-page.md) | PDP desktop gallery moves with the page and fits the window at rest | accepted |
| [0037](0037-record-and-cover-grade-lines.md) | Grading reads `Record: …`, plus `Cover: …` when the cover is graded | accepted |
| [0038](0038-mobile-filters-layer.md) | Mobile filters: full-screen layer, nested levels, draft until Apply; sort is a native select | accepted |
| [0039](0039-mobile-card-image-max-96.md) | Mobile product card: the image column is at most 96px | accepted |
| [0040](0040-card-title-links-to-pdp.md) | The product card title links to the product page | accepted |
| [0041](0041-plp-active-filter-replaces-breadcrumbs.md) | PLP: no breadcrumbs, only the filter reached from a link (artist, label, subgenre, tag) | accepted |
| [0042](0042-conditions-comment-own-line.md) | The stacked conditions comment is its own line, 4px from the cover grade like every line of the block | accepted |
| [0043](0043-hover-only-with-a-pointer-no-autofocus.md) | Hover only where the device hovers; nothing is focused on page or layer open | accepted |
| [0044](0044-bag-is-a-page.md) | The bag is a page; one line per copy; adding does not hold | accepted |
| [0045](0045-button-active-is-the-current-page.md) | Button `active` = the current page: a link with aria-current, never disabled | accepted |
| [0046](0046-added-to-bag-label.md) | A copy in the bag: its Add buttons read "Added to bag" and open the bag | superseded by 0054 |
| [0047](0047-added-to-bag-tick.md) | "Added to bag" carries a tick as its trailing icon | superseded by 0054 |
| [0048](0048-macro-genre-and-genre.md) | Genre = the Discogs style (was "subgenre"); the Discogs genre is the macro genre, not shown | accepted |
| [0049](0049-toast-feedback.md) | Toasts carry Undo and off-screen news; everything else stays inline | accepted, amended by 0050, 0052, 0053, 0071 (top) |
| [0050](0050-added-to-bag-toast.md) | Add to bag shows a toast too; an action that is also on the page lets the toast time out | accepted |
| [0051](0051-toast-dashed-border.md) | The toast border is dotted: dashed [1,1] | superseded by 0053 |
| [0052](0052-toast-clear-of-rounded-corners.md) | On mobile the toast sits 2 × medium-small above the bottom, plus the safe area | superseded by 0055 |
| [0053](0053-toast-border-dash-16.md) | The toast border is dashed [16,16], like the drop zone | accepted |
| [0054](0054-in-bag-add-becomes-remove.md) | A copy in the bag: its Add buttons read "Remove" and take it out | superseded by 0058 |
| [0055](0055-toast-mobile-gap-16.md) | On mobile the toast sits medium-small above the bottom, or the safe area if larger | superseded by 0071 |
| [0056](0056-player-sample-number-is-queue-position.md) | The player's sample number is the sample's position in the queue | accepted |
| [0057](0057-shipping-estimate.md) | Shipping: rate tables, max records per package, an estimate in the bag by country | accepted |
| [0058](0058-in-bag-opens-the-bag.md) | A copy in the bag: its Add buttons become "In bag" (secondary + tick) and open the bag | accepted |
| [0059](0059-reserved-opens-notify-me.md) | A reserved copy reads "Reserved" (secondary + clock), stays active, opens the Reserved dialog with Notify me | accepted |
| [0060](0060-mobile-menu.md) | Mobile menu: a full-screen layer from the hamburger, Account is its entry point | accepted |
| [0061](0061-search-results-page.md) | Search: a results page that is a PLP; sold copies stay visible behind "Show sold out" | accepted |
| [0062](0062-search-field-clear-and-submit.md) | Search field: the magnifier submits, a × clears while there is text; on mobile the field is in the menu | accepted |
| [0063](0063-input-focus-ring-on-the-field.md) | Input focus: the ring goes around the whole field, not the native control inside it | accepted |
| [0064](0064-sold-line-in-the-bag.md) | A sold copy in the bag: name struck through, "SOLD OUT" beside the struck price, a note above Checkout | accepted |
| [0065](0065-reserved-button-notify-me.md) | Reserved: Add button "(Reserved) Notify me" with an envelope; the bag line looks like a sold one | accepted |
| [0066](0066-icons-are-non-scaling-strokes.md) | Icons are 1px strokes that keep their thickness at any size | accepted |
| [0067](0067-text-moderate-meets-aa.md) | `text/moderate` is black at 56%: 4.5:1 or more on every ground it sits on | accepted |
| [0068](0068-trade-is-a-conversation.md) | Trade: "not for sale, convince me"; the offer page asks for an introduction and starts a conversation, no shipping rule | accepted |
| [0070](0070-traders-prove-their-profiles.md) | Traders give Discogs + Instagram or Facebook and prove them by sending Gio a two-word password from each; the conversation stays by email | accepted |
| [0069](0069-which-record-searches-discogs.md) | "Which record" in the offer form searches Discogs releases while typing and accepts release links; plain text stays possible | accepted |
| [0071](0071-toasts-at-the-top.md) | Toasts sit at the top: below the visible sticky header, top-right on desktop, full width on mobile | accepted |
| [0072](0072-minimum-order.md) | Minimum order: records only (shipping excluded), set in admin Shipping; the bag says what is missing and Checkout waits, described by the note | accepted |
| [0073](0073-genre-tag-chip-shows-the-value.md) | PLP genre / tag chip shows only the value; the type stays in the remove button's accessible name | accepted |
| [0074](0074-bag-item-gap-matches-product-card.md) | Bag item row gap = ProductCard column gap (`gutter/small`), in Figma and code | accepted |
| [0075](0075-ship-to-lists-served-countries.md) | Bag "Ship to" lists only the countries in a zone with rates, derived from the shipping config | accepted |
| [0076](0076-footer.md) | Site footer: newsletter slot (off until Privacy names Buttondown), the mobile menu's links, Instagram/Discogs, legal + copyright; same tokens as the header | accepted |
| [0077](0077-blocking-message-in-a-red-box.md) | A message that blocks an action or changes the order (minimum, sold out lines) sits in a red box (`alert`); new tokens `red` + `surface/alert` | accepted |
| [0078](0078-unavailable-name-in-red.md) | Bag: SOLD OUT / RESERVED in an inline red `alert`; record name plain, no strikethrough | accepted |
| [0079](0079-legal-pages.md) | Legal pages (Impressum, Privacy, Terms, Withdrawal, Shipping): one text template, text in `content/legal/*.md`, Gio's data in `site.json` → legal; Inter self-hosted | accepted |
| [0080](0080-one-icon-per-name.md) | One icon per name: the "-ultra" drawings replaced the originals and took their names; no suffixed copies (amended: icon-bars-three, code re-aligned with Figma icons) | accepted |
| [0081](0081-select-ring-for-keyboard-only.md) | SelectButton (Sort): the focus ring shows for keyboard focus only; after a mouse pick focus stays, the ring hides | accepted |
| [0082](0082-year-or-decade.md) | Year field takes an exact year or a decade ("1990s"): `year` stays a number, `year_precision` = year / decade | accepted |
| [0083](0083-view-in-store-button.md) | Admin action panel: the button that opens the live shop page reads "View in store"; "Preview" names only the in-admin shop preview | accepted |
| [0085](0085-home-page.md) | Home page: Just in (8 newest, sale and trade mixed, Play all), Genres, About; PLP grid on desktop, Genres on top on mobile; store name lit as the current page (amended 2026-11-15) | superseded by [0120](0120-home-v2.md) |
| [0086](0086-sold-out-cross.md) | Sold-out images: tried cross / label / greyscale, rolled back: a sold copy's images look like an available one's (text says sold). Player Add to bag reads "Sold out" for a sold copy | accepted (image rule replaced by 0338: badge) |
| [0087](0087-admin-memo.md) | Admin Memo: Gio's list of records to sell later (free text or a Discogs release), mobile-first rows; Create listing from a memo fetches the release and takes it off the list | superseded by 0171 |
| [0088](0088-product-card-hover.md) | Product card hover: the whole card takes the new `surface/hover` (= black-a4); Figma `product card` state=default/hover | accepted |
| [0089](0089-admin-mobile.md) | Admin on mobile: AdminBar + menu dialog (MenuLayer), ListingRow instead of tables, bulk bar and form actions (ActionBar) sticky at the bottom, Shipping fields stacked, 44px tap areas on touch | accepted |
| [0090](0090-photo-of-the-label.md) | Memo: "Photo of the label" reads the label with a free vision model (Cloudflare Workers AI), the text lands in Record and searches Discogs by barcode, cat. no., then artist + title; the photo is never stored | accepted; Memo removed (0171), lives in Create (0092) |
| [0091](0091-progress-bar.md) | ProgressBar (4px, black on surface/subtle); Memo photo shows an estimated progress that eases and never claims 100 % early | accepted |
| [0092](0092-photo-in-create.md) | Create listing: Photo of the label beside Fetch Discogs; a release picked from the photo goes into Discogs match and is fetched | accepted |
| [0093](0093-private-seller-slim-legal.md) | Private seller: no Impressum or Withdrawal, /contact/ = email + form, one-screen Privacy, Terms = a few lines on private sale | accepted |
| [0094](0094-header-logo-only-when-it-fits.md) | Header: the logo shows only when menu + logo + store name + actions fit in the row (measured, Figma boolean `logo`); the store name always stays | superseded by 0183 |
| [0095](0095-mobile-breakpoint-960.md) | Mobile layout below 960px (was 768): the desktop header needs ~910px even without the logo, so 768–910px scrolled sideways | proposed |
| [0096](0096-coming-soon-page.md) | Coming-soon page on rythem-works.com (store name, Opening soon, text, newsletter, Contact/Privacy/Terms) while the shop is on staging behind a login; noindex everywhere until launch | accepted |
| [0097](0097-favicon-logo.md) | Favicon = the logo illustration on shop, admin and coming-soon; SVG inverts in dark mode, white square only for the iOS icon | refined by 0127 |
| [0098](0098-checkout-thanks-and-returns.md) | Checkout: /checkout/thanks/ (layout of the empty bag, Figma `order thanks`, no order details: they are in the email); cancel and failures are toasts in the Bag | accepted |
| [0099](0099-admin-page-ground-cream.md) | Every admin page on cream: primitive `scotch-mist` #fdfbdd, semantic `surface/page` (frontend accent, backend scotch-mist) on html / screen frames | accepted |
| [0100](0100-admin-orders-and-sell-again.md) | Admin Orders (#orders: To ship / Shipped / All; order page with Ship to, Total, Buyer, Payment; Mark as shipped + tracking) and Sell again (twin draft listing of a sold copy, same release, new SKU) | accepted |
| [0101](0101-customer-account.md) | Customer account = the verified email: sign in with a 6-digit code, orders found by email (guest ones too), only emails with orders; /account/, /account/order/, /account/details/ | accepted |
| [0102](0102-trade-switch.md) | Trade switch (admin → Settings, `shop_settings.trade_enabled`): off = no trade page, link, record, legal passage or mention; the server refuses offers | accepted |
| [0103](0103-newsletter-own-double-opt-in.md) | Newsletter: our own double opt-in (Supabase `newsletter` + Resend + Buttondown API), signup answers in place, one click in the email confirms on /newsletter/confirm/; Buttondown's form stays as fallback | accepted |
| [0104](0104-space-above-footer.md) | Space above the site footer: `dimension/footer-gap` (96px) as the footer's padding-top, above its top border, desktop and mobile; pages add no room for it | accepted |
| [0106](0106-admin-content.md) | Admin Content (#content): About you (profile), Pages (sections in page order), Short texts (plain), one Save per block → rebuild; interface text stays in code; Settings → Who I am off = Store profile, no personal info, trade off. 0105 skipped (used by the reverted #151) | accepted |
| [0107](0107-admin-bulk-create.md) | Admin Bulk create (#bulk): files named record_role grouped per record, label read by the AI → Discogs, overview with states + review one by one (Next / Skip), Create N drafts; drafts may be incomplete (migration 0026), checked on publish | superseded by 0172 |
| [0108](0108-photo-sizes-and-light-samples.md) | Photo sizes and lighter samples, made in the admin at upload: copies 200/400/800 next to each 1600 photo (`photos/<uuid>-w400.webp`, list in `packages/images`), srcset + sizes on the shop only for photos whose copies the build found; Settings → Make photo sizes for older photos; mp3 above ~160 kbps → 128 kbps (lamejs) | accepted |
| [0109](0109-upload-progress.md) | Upload progress: real ProgressBar per file (Create) and per record (Bulk) while a sample converts (0–60 %) and uploads (60–100 %); the phase in words; a sample left at its bitrate is always reported | accepted |
| [0110](0110-sample-clip.md) | Clip a sample: Length Full / Clip 30s / 60s / 90s in the Samples overview; cut in the browser from 0:00, hard cut (no fade), 128 kbps, new file; play previews the clip; Full restores | accepted |
| [0111](0111-custom-title-from-discogs.md) | Custom title: From Discogs button under the field (only with a Discogs release) fills "Artist - Title" from Discogs; the shop links the release artists found in any custom title (derived, not stored) | accepted |
| [0112](0112-short-slugs.md) | Slugs at most 80 characters, cut at a word (slugify, migration 0027): a compilation slug of 300+ characters broke every shop build | accepted |
| [0113](0113-create-sections-and-fetch-from-label.md) | Create listing: section nav (desktop left column nav 2 + main 7 + side 3, mobile sticky row), a heading per section, Discogs + Images first, Custom title in Artist & title, Fetch from label reads the listing images in order | accepted |
| [0114](0114-markers-and-price-block.md) | Create listing: a `Marker` circle draws the eye to a block (line number in ListingLine, "€€" in PriceFields, 0 gap to the fields); Label and Price split into two sections (Price = Sale type + Price) | accepted |
| [0115](0115-pdp-gallery-every-photo.md) | PDP gallery and admin preview show every photo, cover first; one photo is shown once (no more repeating the cover as copy photo) | accepted |
| [0116](0116-checkout-first-to-pay.md) | Checkout holds nothing: Stripe authorizes, the first paid session gets the copies (captured), the others are cancelled and never charged; "Reserved" only for manual holds | accepted |
| [0117](0117-no-section-nav.md) | Create listing: the section nav (anchor links on the left, 0113) is removed in Figma and code; headings, order, markers and Price block stay; layout back to main 8 + side 4 | accepted |
| [0118](0118-listing-status-and-save-feedback.md) | Create / Edit listing: `listing status` at the top of the side column (status, when, SKU, Unsaved changes, shop update), toast after a save, errors in an Alert, `change status` replaces the read-only Status field | accepted |
| [0119](0119-pdp-sticky-scroll.md) | PDP desktop: gallery and record anchor 8 below the header, "More for sale" (12 records, title band anchored, "View all for sale" at the end) scrolls over them; `product return card` on the gallery takes you back | accepted |
| [0120](0120-home-v2.md) | Home v2: welcome line, genres + grid/list toggle, "This week (n)" and "Recent" shelves of 6 sale records around a dashed newsletter box; mobile = full-width tiles with a swipe gallery; replaces 0085 | accepted |
| [0121](0121-newsletter-dialog-and-gallery-peek.md) | Newsletter links open a newsletter dialog instead of scrolling; mobile swipe galleries (PDP, home tiles) show the next photo; no tile counter on the home; mobile intro 16/16; staging ✎ links removed | accepted |
| [0122](0122-pdp-breadcrumbs-section-genre.md) | PDP breadcrumbs = section / genre, both links (genre → `?genre=`); no format, no current-page item, no macro-genre fallback; "/" inside the item | accepted |
| [0123](0123-admin-list-thumbnails.md) | Admin lists (Listings table + mobile rows, order records) show the first photo as a 40 × 40 `Thumbnail` (200 px copy), empty square without a photo; backend `surface/support-1` = black-a8 as in Figma | accepted |
| [0124](0124-image-placeholder-surface-media.md) | Record images (cards, tiles, thumbnails, gallery, player, bag, return card, admin photos) sit on new `surface/media` = black-a4 while loading or empty, no more light blue; `surface/support-1` is tags and chips only | accepted |
| [0125](0125-create-actions-on-listings.md) | Create listing and Bulk create leave the admin bar (desktop nav, mobile bar, menu) and become actions of the Listings page (`ListingsHead`); #new / #bulk mark Listings as the current section | accepted |
| [0126](0126-home-view-toggle-in-shelf-head.md) | Home grid / list toggle moves from the side column into each shelf head, between Play all and See all (desktop only, still switches every shelf) | accepted |
| [0127](0127-favicon-per-environment.md) | Favicon ground per environment from Figma component `favicon` (logo in multiply): live white, staging acid-green, admin negative (black ground, white logo); shop picks staging/live by host (`site.json` → `liveHosts`) | grounds refined by 0329 |
| [0128](0128-listings-tabs-and-search.md) | Admin Listings: tabs Live · Drafts · Sold · Archived (no All, Live default; reserved in Live, traded in Sold) + `ListingsFilter` search (SKU, name, label; case and accent insensitive) that narrows every tab and its count | accepted |
| [0129](0129-manual-listing-order.md) | Manual order: `listings.sort_order` set by drag & drop in admin Listings (`useDragOrder` + `DragHandle`, FileList's logic), one global order filtered by every tab and shop list; new and published-from-draft go on top; home shelves stay by date | accepted |
| [0130](0130-privacy-legal-minimum.md) | Privacy at the legal minimum (GDPR Art. 13): one bullet per processing (data, provider, basis, retention), generic (provider categories, no names, no controller name: accepted risk), one transfers line, rights | accepted |
| [0131](0131-cookieless-analytics.md) | Shop analytics = PostHog EU, cookieless (nothing on the device, no banner): page views, sources, heatmaps, web vitals, named events (search, filters, samples, bag, checkout…) and `template` on every event; no recordings; never on the admin | accepted |
| [0132](0132-contact-form-proof-of-work.md) | Contact form bots: invisible proof of work (signed puzzle from the function, solved in the background), honeypot, 3 s time trap; no cookies, no third party, no visible widget | accepted |
| [0133](0133-weekly-dispatch-wednesday.md) | Dispatch at least once a week, usually Wednesday: full rule (paid by Tuesday → Wednesday, never more than a week) on the Shipping page, one line after paying (thanks, email, Account); nothing before paying; no admin setting | accepted |
| [0134](0134-terms-and-shipping-generic.md) | Terms and Shipping like Privacy: minimal, no provider names, no unconfirmed numbers, no links to missing pages; no placeholders left | proposed |
| [0135](0135-memo-create-draft.md) | Memo: Create draft in one tap (no form): release fetched as Fetch Discogs, free text = line 1; memo leaves the list, toast with Open | superseded by 0171 |
| [0136](0136-file-names-for-scans-and-clips.md) | File names `<sku>_<role>_<slug>` (roles of Bulk, slug = what is in the file, ignored by the parser); Edit listing side → File names with Copy (name without extension) | accepted |
| [0137](0137-label-scanner-app.md) | Label scanner: macOS app (SwiftUI + ImageCaptureCore): fast preview of the 7" zone, turnable square, name typed or pasted (admin File names → Copy all), auto-save to a chosen folder, format + resolution | accepted |
| [0138](0138-scanner-v2-admin-drafts-and-fluid-turn.md) | Scanner v2: sign in, pick an admin draft, image list (position = role = file name, drag to reorder renames files), proxy for fluid drag/turn, orientation glyph + guide lines + angle badge, arrow-key nudge | proposed |
| [0140](0140-memo-bulk-actions.md) | Memo bulk: checkbox per row, Select all, Listings bulk bar; Create drafts (one at a time, reuses 0135) and Remove (Undo), both confirmed | superseded by 0171 |
| [0141](0141-scanner-samples-tab.md) | Scanner Samples tab: Zoom session copied (SD never written), clips dragged onto draft clip slots, preview with optional trim, export WAV + MP3 320 with ID3 + side label cover; no normalization (parked); one drafts column (full list, filter, media icons) for Scans and Samples | proposed |
| [0142](0142-scanner-push-to-admin.md) | Scanner Push to admin: button next to the SKU (push / pushing / synced / failed), uploads scans (WebP + sizes) and clips (MP3 128) via sign-upload, `scanner-push` attaches them to the draft; asks before replacing what the admin has | proposed |
| [0143](0143-scanner-background-jobs.md) | Scanner background jobs: export and push queued, keep running when another SKU is selected; progress on the draft row (`job progress`) and in a bottom `activity bar` | proposed |
| [0144](0144-scanner-automatic-export.md) | Scanner: clip export automatic (files mirror the assignments, rewritten on label scan / trim / swap); media chips red / orange (started) / green (complete); tokens orange, surface-warning, text-on-warning | proposed |
| [0145](0145-scanner-new-draft.md) | Scanner New draft: search Discogs in the drafts column, one click creates the draft (same mapping as Memo, moved to `packages/listing-draft`, Edge Function `scanner-draft`); warns when the release is already listed | proposed |
| [0146](0146-admin-back-to-list-file-names-removed.md) | Admin: Back link to the Listings tab that holds a listing (`#listings/<tab>`); File names / Copy section removed (the Scanner names files now, 0145), FileNameRow dropped, BackLink added | proposed |
| [0147](0147-custom-title-links-by-hand.md) | Custom title links set by hand: LinkedInput (select → bar with Link artist / Clear link, never takes the focus; ⌘K menu), links = character ranges in `listings.custom_title_links` (migration 0031); From Discogs pre-links the lines' artists; no help text | accepted |
| [0147](0147-scanner-free-scans.md) | Scanner: deselect the draft (× / Esc / click again) → Free scan: dated editable name scan_<date>_<time>, never overwrites, saved in a Free scans subfolder, session list; no push / clips without a draft | proposed |
| [0148](0148-release-credits-searchable-producers.md) | Release credits: every Discogs credit stored (`release_credits`, artist entities + role + printed name), producers and their name variations searchable in the shop, not shown; filled on save and by the `release-credits` backfill | accepted |
| [0149](0149-scanner-toast-undo.md) | Scanner: every removal (scan, free scan, clip slot, WAV, session clip, Clear session) shows the DS toast with Undo (and ⌘Z), no confirm; Undo restores the files from the Trash and the app state; ~6 s, a new one replaces it; top right; VoiceOver announcement; errors inline | proposed |
| [0150](0150-admin-discogs-link.md) | Admin Create / Edit listing: "On Discogs ↗" link (`DiscogsLink`, Figma `discogs link`) under Discogs match, in every status, new tab, while the field holds a release | accepted |
| [0151](0151-backend-tags-light-blue.md) | `surface/support-1` light blue in the backend too: admin tags and chips as in the shop (0123 had made them black-a8) | accepted |
| [0152](0152-check-your-wantlist.md) | Check your wantlist: Discogs OAuth (private wantlists too); function `discogs-oauth` only signs, the browser reads the wantlist and matches it (never reaches the server, nothing stored, no cookies); `/wantlist/` with Exact matches / Other pressings; footer + menu link; admin switch (migration 0033); `trade step` → `step`, one `setting` component | accepted |
| [0153](0153-scanner-label-crop-by-record-size.md) | Scanner: label crop by record size, 7" = 3.8" (96.52 mm), 10" / 12" = 4" (101.6 mm); one value in `SizePreset.labelMM` | accepted |
| [0154](0154-scanner-free-scans-clear-list.md) | Scanner free scans: "Clear list" in the Free scans head empties the session list only, files stay in Free scans; toast with Undo (0149); not shown with a draft | accepted |
| [0155](0155-save-draft-and-new.md) | Admin Create / Edit listing: "Save draft and new" (action panel third slot) saves the draft and opens a blank Create listing; desktop only, Back returns to the saved draft | accepted |
| [0156](0156-discogs-match-search-while-typing.md) | Admin Create / Edit listing: Discogs match searches Discogs while typing (release list, pick = link + Fetch Discogs); link/number still by Fetch Discogs; shared `useDiscogsSearch` with Memo | accepted |
| [0157](0157-scanner-sample-boost.md) | Scanner audio: every exported file (WAV, MP3 320, MP3 128 of Push to admin) gets plain gain +8 dB, capped so the peak stays at −2 dBFS; no limiter, no normalize | accepted |
| [0158](0158-best-offer.md) | Best offer: sale listings with `price_mode` 'offers' (migration 0034) show "Best offer" + "Make an offer", never in the Bag; offer form with honeypot + proof of work + time trap + email confirmation, no minimum; admin Offers (Accept → Reserved 48 h + payment link, Decline → email); `OfferRow`, `PriceFields` note | accepted |
| [0159](0159-discogs-link-in-side-column.md) | Admin listing: Discogs link in the desktop side column (stays visible while scrolling), under the field on mobile; amends 0150 placement | accepted |
| [0160](0160-scanner-update-draft.md) | Scanner: Update (⌘R, and on return to the app) re-reads the open draft and the list from the admin | accepted |
| [0161](0161-show-sold-out-only-when-sold.md) | "Show sold out" in the filters only when the page has a sold record (build-time) | accepted |
| [0162](0162-drafts-filter-column.md) | Admin Listings → Drafts: filter column (Status ready/incomplete, Missing, Photos, Samples, Section, Format) with the shop's `Filters`; 0028 rules; desktop only | accepted |
| [0163](0163-listings-full-width-overview-columns.md) | Admin Listings full width; columns Format, Grading, Genre, Photos, Samples; missing = "—" in text/moderate | accepted |
| [0165](0165-scanner-push-all.md) | Scanner: Push all on the drafts column, pushes every listed draft out of sync, skips synced, one question for the batch | accepted |
| [0166](0166-listings-year-column.md) | Admin Listings: Year column after Format (1983 or 1990s), every tab | accepted |
| [0167](0167-home-more-records-view-all.md) | Home: Recent shows 12 records, then a full-width "View all for sale" → /sale/ | proposed |
| [0168](0168-attribute-records-checklist.md) | Genre and tag pages: every copy as a ListingRow with a checkbox; a tick saves at once | proposed |
| [0169](0169-admin-dashboard.md) | Admin Dashboard = landing page, first in the nav: Now (online, inventory value without best-offer copies, to ship, offers, drafts) + Sales by period (sold online / off the site, money taken gross, average, days to sell); DS `Stat`; no migration | accepted |
| [0170](0170-delete-order.md) | Admin Order: Delete order (confirm dialog; records back on sale or kept sold); Stripe untouched | accepted |
| [0171](0171-memo-removed-drafts-are-the-reminder.md) | Memo removed: a draft is the reminder; photo with no Discogs match titles line 1; leftover memos become drafts on Listings | accepted |
| [0172](0172-bulk-create-removed.md) | Admin Bulk create removed (the Scanner makes drafts and pushes files, 0142/0145): no #bulk, BulkRecord / BulkHelp dropped, ListingsHead without Bulk create | accepted |
| [0173](0173-scanner-waveform-peak-differences.md) | Scanner waveform: one tone, 480 thin bars, height = (bar peak / clip peak)² so differences between peaks show; display only | accepted |
| [0174](0174-curated-collections.md) | Curated collections: cards under the home intro → /collections/<slug>/ (rules Years / Genres / Tags, AND between, OR inside), admin → Collections with drag order; every PLP lists sold records last (off for now, 0334) | accepted |
| [0175](0175-header-home-link.md) | Header: logo + store name = one link to the home; a link to the current page (the home too) reloads it softly, the player keeps playing | accepted |
| [0176](0176-collection-cards-fill-the-row.md) | Home collection cards share the full row (1 = whole, 2 = halves…), as many per row as fit at min width 200 desktop / 144 mobile; wrapped cards keep the column width | accepted |
| [0177](0177-scanner-clip-videos.md) | Scanner: Video tick per clip → <name>.mp4, square 1080, label crop of that side still + the clip (same trim and boost), for Instagram feed and Reels; automatic like MP3/WAV, no label = no video | accepted |
| [0178](0178-collection-as-active-filter.md) | Collection PLP: the collection is a removable chip in the active filter row (→ /sale/ keeping filters and sort), no visible heading; EntityChip `removeHref` | accepted |
| [0179](0179-plp-pagination.md) | PLP pagination: records per page in admin Settings (default 20), ?page= in the browser over every card, first/last/current ± 1 with a gap, Previous/Next hidden at the ends (never disabled), fluid on desktop | accepted |
| [0180](0180-admin-sample-video.md) | Admin: every sample in Samples overview has Video image + Download video → square 1080 MP4 (photo + sample) made in the browser (WebCodecs + mp4-muxer, Chrome); default image = label of the sample side; any listing, nothing saved | accepted |
| [0181](0181-plp-filter-column-bottom-padding.md) | PLP filter column: padding-bottom medium-small inside the sticky scroller, so the last option clears the open player (height still minus `--site-player-height`); PLP only, not the `filters` component | accepted |
| [0182](0182-store-renamed-highmuzik.md) | Store renamed HIGHMUZIK (always uppercase in text); code ids follow: `hm-` class prefix, `window.Highmuzik*`, `highmuzik-*` keys, bundle id `com.highmuzik.scanner`; domain switch in a second change | accepted |
| [0183](0183-header-wordmark-logo.md) | Header logo = the HIGHMUZIK wordmark (`Logo`), 64 / 48 tall, shrinks when short of room; store name only as the link's accessible name; favicons and Scanner icon = `logo mark` "HM"; supersedes 0094; old illustration kept unused (`logo.png`) | square uses superseded by 0329 |
| [0184](0184-mac-app-named-zanza.md) | Mac app = ZANZA (platform tool, not "HIGHMUZIK Scanner"); ids back to `xyz.gio-d.zanza.scanner`, nothing to migrate | accepted |
| [0185](0185-zanza-logo-mac-app-icon.md) | Old illustration = ZANZA logo (Figma `zanza logo`); Mac app icon = ZANZA logo on acid green, not HM; shop favicons stay HM | favicons superseded by 0329 |
| [0186](0186-accepted-offer-in-the-bag.md) | An accepted offer goes in the Bag after signing in with the offer's email (code; sign-in replaced by 0188); offer price + "held until" on the line, EXPIRED when the 48 h end; checkout re-checks the offer by account; no minimum with an offer; replaces the pay page of 0158 | accepted |
| [0187](0187-decline-offer-message.md) | Decline an offer with an optional message to the buyer (in the email after "This time I'll pass."); `dialog` gets the `field` slot | accepted |
| [0188](0188-accepted-offer-by-link.md) | An accepted offer goes in the Bag from its email link, no sign-in: the Bag keeps the link's token, checkout re-checks it, Stripe gets the offer's email; replaces the sign-in of 0186 | accepted |
| [0189](0189-reserved-notify-me-best-offer.md) | Every reserved copy reads "(Reserved) Notify me", Best offer too; the offer's own buyer reads "In bag" | accepted |
| [0190](0190-accepted-offer-remembered.md) | The buyer of an accepted offer keeps it after Remove: their card / PDP / player read "Add to bag" while the hold runs, PDP line = `offer actions` state=accepted | accepted |
| [0191](0191-accepted-offer-price.md) | The buyer of an accepted offer sees "Your offer · 25€" in the price slot of card, tile and PDP | accepted |
| [0191](0191-combined-a-b-video.md) | Admin A+B video: First + Then sample in one MP4, each on its own Video image, hard cut; defaults side A then side B; admin only | accepted |
| [0192](0192-shop-samples-at-one-level.md) | The shop's 128 kbps samples play at one level (−11 LUFS, light limiter capped at 6 dB, peak −2 dBFS), one script for admin and Scanner; WAV / MP3 320 keep 0157; Settings → Level samples for the old ones | accepted |
| [0193](0193-scanner-push-in-parallel.md) | Scanner: Push to admin runs in parallel with exports (one lane per job kind) and sends a copy of the scans taken when planned; activity bar one line per running lane | proposed |
| [0194](0194-record-video-one-frame-a-second.md) | Admin record videos: one frame a second (still picture) + keyframe on the A+B cut, AAC frames placed by hand (Safari/iPhone audio fix); server rendering next | accepted |
| [0195](0195-record-videos-on-the-server.md) | Admin record videos made on the server (render-video → GitHub Actions ffmpeg → R2, video_jobs 0042): Make video, then Download next to it; browser fallback until set up; no email | proposed |
| [0196](0196-scanner-price-tab.md) | Scanner Price tab (⌘3): the admin's Price and Conditions fields for the picked draft, written straight to the listing columns (no copy, no migration); Save / Save and next; € chip on draft rows | proposed |
| [0198](0198-scanner-push-faster.md) | Scanner Push makes and uploads photos and clips 3 at a time (scan decoded once, one token refresh); web-level.js ~2.5x faster with the same result (admin too); server-side levelling weighed and not taken | proposed |
| [0199](0199-admin-listing-nav-jump-to.md) | Admin Edit listing: Back is a Button secondary small with leading chevron-left; Jump to opens the listings of the same Listings tab (search combobox + ReleaseOption rows with thumbnails, current underlined); BackLink removed | proposed |
| [0200](0200-admin-take-photo.md) | Admin Take photo: a phone photo of a 7" record → Full + Label crops like the Scanner (sheet or outline perspective, centred on the hole, light evened on the paper, drag to turn); Label → photo 1/2, Full → `original_keys` (kept, not shown) | proposed |
| [0201](0201-bargain-crate.md) | Bargain crate: `listings.bargain` (0046), flag in admin Price; `/bargain-crate/` as a third header tab; on the other PLPs bargain records hidden until "Show bargain crate" (off by default, `?bargain=show`); kept off the home and curated "More for sale" | proposed |
| [0202](0202-scanner-originals-online.md) | Scanner: the whole-record originals go to R2 `originals/` + `original_keys` on Push and in a backfill once per launch (any listing status, ledger `.originals-online.json` in the Originals folder, rescans replace their key; never shown) | proposed |
| [0203](0203-admin-create-bargain.md) | Admin Create bargain: mobile Menu → `#bargain` opens Take photo; Create draft = Label + Full uploaded, draft saved with SKU ("Untitled bargain", 7″, For sale, `bargain`), camera again for the next record | proposed |
| [0204](0204-create-bargain-two-sides.md) | Create bargain: side A → side B → one check, Save & next saves in the background; camera on for the session, viewfinder fits the screen, no toasts; Live or Phone camera (native) | proposed |
| [0205](0205-crate-photo-scanner-look.md) | Take photo / Create bargain: colour, contrast and sharpness matched to the Scanner, one fit per camera (phone, live) | proposed |
| [0206](0206-listing-paid-private.md) | Paid: what Gio paid for a copy, Input after Price in admin; private table `listing_costs` (0048), admin-only, never in the shop or the Scanner | accepted |
| [0207](0207-unset-grading.md) | Side A grading "Unset" (null on a live copy, migration 0049): publish before grading; Unset copies may go live without a price (no price, no Add to bag); Listings Grading column "Unset", search "unset" | accepted |
| [0208](0208-create-bargain-phone-camera-only.md) | Create bargain: the phone's own camera only, Live viewer removed | decided |
| [0209](0209-admin-tabs-in-url.md) | Admin: the current tab is in the URL (#listings/draft, #orders/shipped, #offers/all, #dashboard/year); refresh keeps it, Back / Forward step through tabs | accepted |
| [0210](0210-price-ellipse.md) | Store prices in an ellipse: Figma `price` (size × outline), code `Price`; card, tile, PDP, return card; Bag and order history stay plain | accepted |
| [0211](0211-color-mode-switch.md) | Color mode switch: every `_config` mode in tokens.json (`configModes`, keyed by Figma modeId), picked in admin → Settings (site_texts `setting.color_mode`), shop `<html data-config>` | superseded by 0213 |
| [0212](0212-temporary-palette-picker.md) | TEMPORARY: native palette picker on staging (not on live hosts), switches the `_config` mode instantly in the browser (localStorage), until the palette is final | superseded by 0213 |
| [0213](0213-palette-mode-5.md) | Palette: `_config` Mode 5 is the default (accent #cfd1de, support-1 #96e87b), tests stay in Figma only (no mode set on pages); `text/moderate` → black-a58 (4.55:1 worst ground); replaces 0211 and 0212 | accepted |
| [0214](0214-background-dot-pattern.md) | Shop background: irregular 1 px dot pattern (~48 px average spacing, seamless 960 px tile from Figma `dot pattern`) as a mask on `.hm-page::before`, colour = token `pattern-dot` | accepted (back in force by 0216) |
| [0215](0215-background-dash-pattern.md) | Shop background: 2 px dashes at random angles (Figma `dash pattern` direction=random) replace the dots of 0214, also behind the sticky header and the player; staging-only picker (dashes / dots / none, localStorage `hm-pattern`) | rolled back by 0216 |
| [0216](0216-back-to-dots.md) | Shop background back to the dots of 0214, only on the page (not on the sticky header / player); 0215 dashes and the staging picker removed | accepted |
| [0217](0217-admin-listing-status-chips.md) | Admin Listings: Grading, Photos and Samples as the Scanner's red / orange / green status chips (`MediaStatus` = Figma `media status`, new kind=grading), also under each mobile `ListingRow` | accepted |
| [0218](0218-scanner-archive-environment.md) | Scanner: Archive environment ("rip mode") for Gio's own records: Shop / Archive switch, same scans, clips, tags and exports; records from Discogs (read once) or by hand; one folder per record, names `<role>_<slug>`, ID3 comment = date added; nothing to the admin | accepted |
| [0219](0219-packaging-cost-per-package.md) | Shipping: each package has a Packaging cost (€, `cost_cents` in the config), added to the shipping price of every parcel; the buyer sees one shipping amount, no separate line | accepted |
| [0220](0220-take-photos-any-size-personal-collection.md) | Take photos (was Create bargain): any record size (7" / 10" / 12", Full 180 / 260 / 310 mm, Label 3.8"), sheet v3 with markers and grey scale in one strip, destination Bargain crate or Personal collection (admin, private archive records, migration 0050) | accepted, Personal collection amended by 0221 |
| [0221](0221-personal-collection-records-are-listings.md) | Personal collection records are listings of section `personal` (never public: always draft/archived): tracks, Discogs, samples, Scanner, bulk Move to Bargain crate / Delete; collection_records moved and dropped (migration 0051) | accepted |
| [0222](0222-scanner-archive-is-personal-collection.md) | Scanner Archive = the admin's Personal collection: archive.json is the local cache linked by listingId, sync both ways, Push to admin in the Archive, Rips names unchanged, Shop leaves personal drafts out | accepted |
| [0223](0223-scanner-archive-info-tab.md) | Scanner Archive Info tab (⌘3): Discogs release + Pull from Discogs, record fields as Add by hand; Save updates the admin listing then renames the Rips files | accepted |
| [0224](0224-move-between-archive-and-shop.md) | Move a record between the Personal collection and the shop: drafts only; admin bulk Move to Shop / Move to Personal collection; Scanner Move to Shop (Info) / Move to Archive (Price), files copied with the other side's names | accepted |
| [0225](0225-scan-any-side-first.md) | Scanner: click an empty image position to scan it next (Label B without Label A); Archive images chip asks only for sides with clips | accepted |
| [0226](0226-audio-level-note.md) | Audio files carry a "HIGHMUZIK level" TXXX note of how their volume was processed; a noted file never gets a second boost | accepted |
| [0227](0227-live-listings-in-scanner.md) | Scanner Shop list shows live listings too (add photos and clips); Move to Archive hidden on live | accepted |
| [0228](0228-archive-push-all-and-delete.md) | Scanner Archive: Push all row as in the Shop; right-click Delete Record (admin Personal collection + archive.json, Rips files kept) | accepted |
| [0229](0229-push-never-replaces.md) | Scanner Push / Push all only add what the admin lacks, no question; right-click "Push and Replace Admin Files" to replace | accepted |
| [0230](0230-trade-and-offer-in-price-ellipse.md) | Trade and Best offer copies show "Trade" / "Offer" in the price ellipse instead of no price, so samples stay right | accepted |
| [0231](0231-republish-is-new.md) | Publishing a draft (also a record unpublished and published again) resets `published_at` too, so it is first on the home shelves as in the shop lists | accepted |
| [0232](0232-home-shelves-follow-live-order.md) | Home shelves follow admin Live order: "New in" = first 12 sale records, Recent = next 12 (replaces This week by date) | accepted |
| [0233](0233-home-position-in-live-list.md) | Admin Live list: small number 1–12 left of the drag handle = place on the home's New in shelf | accepted |
| [0234](0234-scanner-video-from-written-clip.md) | Scanner: a clip already written (no session clip) keeps a Video tick; the video is made later from its WAV/MP3, no second boost | accepted |
| [0235](0235-video-at-least-3-01.md) | Record videos (admin + Scanner) last at least 3:01 (silence + last photo after the sample) so YouTube never files them as Shorts | accepted |
| [0236](0236-scanner-reorder-images-reaches-admin.md) | Scanner Images: drag to reorder works again (own drag and drop + right-click Move Up/Down); in the Archive the admin listing takes the same photo order and the sync goes by key | accepted |
| [0237](0237-light-photos-cards-and-safari-webp.md) | Cards and home tiles stop at the 800 copy (srcset + src); admin photos are WebP in Safari too (vendored libwebp WASM, only when toBlob gives no WebP); Settings → Photo sizes converts old PNG/JPG photos to WebP + copies | accepted |
| [0238](0238-label-families.md) | Label families: `labels.parent_id` (migration 0053), admin Parent label + Sublabels on the label page; a shop label link lists the whole family (top label + sublabels) | accepted |
| [0239](0239-copy-personal-record-to-shop.md) | Personal collection → Copy to Shop: a new shop draft (new SKU) with the same photos, Full photos, samples, videos and Paid; the record stays in the collection | accepted |
| [0240](0240-admin-play.md) | Admin → Play: the taxonomy questions (style, decade, picks, look-alike words) as rounds of ten on the phone, with label photos and clips; answers kept apart in `play_answers` (migration 0054), nothing in the shop changes | accepted |
| [0241](0241-play-quiz.md) | Play → Quiz: what Gio hears (decade, drums, rhythm, voice, lyrics) gives the style on points; the cascade of questions, answers, conditions and rules is his data, edited in the admin (`#play/cascade`), answers can be merged; migration 0055 | accepted |
| [0242](0242-play-discogs-player-new-answer.md) | Play: "On Discogs" on the record card, the shop's Player docked at the bottom as in Edit listing, and a missing quiz answer added from the card (saved in the cascade, rules later) | accepted |
| [0243](0243-play-edit-answers-drawer.md) | `Drawer` (new): a panel on the right edge, the whole screen on mobile, for changing the thing in hand without leaving it; in the Quiz "Edit answers" opens the question's editor of 0241 in it | accepted |
| [0244](0244-quiz-follow-up-questions.md) | Quiz: a subtype is an answer to a follow-up question of its parent answer (`when`), never a sibling answer; "Add a follow-up question" on an answer | replaced by 0245 |
| [0245](0245-quiz-learns-from-answers.md) | Quiz: Gio says what he hears and picks the style; nothing to configure. The suggestion is learned from the records he answered, a subtype is a kind nested under its answer; replaces the points and conditions of 0241 and the follow-up questions of 0244 | style step and suggestion replaced by 0246 |
| [0246](0246-play-groups-labels-come-out.md) | Play: the Quiz only describes (a working style is an optional note, nothing is suggested); labels are names given to groups of described records in Play → Groups (group by one question, split, join, measured thin / big / overlap) | accepted |
| [0247](0247-quiz-never-ask.md) | Quiz: "Never ask this one" next to "Skip this one" leaves a record out of the Quiz and Groups for good (`{ never: true }`); Undo, and "Bring them back" on the games page | accepted |
| [0248](0248-play-checklist.md) | Play → Checklist: the Quiz's questions on one page as checkboxes, record left / questions right, any number of answers per question, nothing hidden; same rows as the Quiz, so Groups reads both | accepted, to try |
| [0249](0249-play-redo-described-records.md) | Play: a described record marked `redo` comes back first in Quiz and Checklist with its remaining answers filled in; bulk changes to answers keep the rows and back them up | accepted |
| [0250](0250-play-measured-from-the-clip.md) | Play: BPM (double time) and swing measured from the clip are a read-only line on the record in Quiz and Checklist; never an answer | trial |
| [0251](0251-record-video-formats.md) | Record videos in 1:1 (YouTube, label full frame, ≥ 3:01), 3:4 and 9:16 (label 1368 px on its own grooves from the whole-record scan, as long as the samples); Format select in admin Samples, one tick per format on each Scanner clip slot; format = end of the file name | accepted, to try |
| [0252](0252-phone-video-to-photos.md) | On a phone, Download of a record video opens the share sheet ("Save Video" → Photos, for Instagram); the server video is fetched before the tap |
| [0253](0253-scanner-video-size.md) | Scanner videos smaller: H.264 1.5 Mbit/s, key frame every 10 s, AAC 192 kbit/s (was 6 Mbit/s + 320, 146 MB for 3 min) |
| [0254](0254-video-stills.md) | Scanner Images tab (⌘3, next to Samples; Price/Info → ⌘4): per label side, ticks 1:1 / 3:4 / 9:16 under previews → JPG of the label (same picture as the videos), independent of clips and videos |
| [0255](0255-rips-video-folders.md) | Rips: 3:4 / 9:16 videos in Video/Videos 3x4, Videos 9x16; side images in Photos 1x1 / 3x4 / 9x16; 1:1 videos stay in Video; names keep the suffix; Shop unchanged |
| [0256](0256-play-which-shelf-board.md) | Play → Which shelf is a board: shelves Gio creates, names, moves on three rows and deletes; records dragged onto them from a crate of seven at random; one shelf per record; Drawers for touch and keyboard | accepted |
| [0257](0257-admin-pages-full-width.md) | Admin: no page max-width (was 1024 with exceptions); forms and text columns keep their own width | accepted |
| [0258](0258-play-sub-shelves.md) | Play → Which shelf: a shelf opens to its own page with sub-shelves (one level), same board; its loose records at the bottom | accepted |
| [0259](0259-play-move-a-whole-shelf.md) | Play → Which shelf: "Move into" in the shelf Drawer: make a shelf a sub-shelf of another, or pour its records into a shelf / sub-shelf; Undo | accepted |
| [0260](0260-play-shelf-views.md) | Play → Which shelf: several views (arrangements) of the same records; select View + Drawer to rename, duplicate, add, delete | accepted |
| [0261](0261-play-shelves-tree.md) | Play → Which shelf: switch Default / Tree on the same board; in Tree the sub-shelves hang under their shelf with their records | accepted |
| [0262](0262-play-shelves-any-depth.md) | Play → Which shelf: sub-shelves at any depth, every shelf opens; replaces the one-level limit of 0258 and the merge of sub-shelves in 0259 | accepted |
| [0263](0263-play-shelf-rows.md) | Play → Which shelf: rows without a limit (always one empty row at the end), Up / Down move a whole row; replaces the three rows of 0256 | accepted |
| [0264](0264-drawer-docked.md) | Drawer `docked`: beside the page, not over it (no backdrop, page pushed, player never covered); desktop only; used for the record in Play → Which shelf | accepted |
| [0265](0265-test-import.md) | Test import (temporary): ripped MP3s → published test listings with made-up price and grading, LP files grouped and matched to tracks, deleted by batch (`import_source`) after a CSV of their categories | accepted |
| [0266](0266-home-links-picked.md) | Home side column: Gio picks genres and tags in admin → Collections (site_texts `home.links`, ids, chip order); none = automatic genres A–Z | accepted |
| [0267](0267-play-drop-on-sub-shelf.md) | Play → Which shelf: a record drops straight onto a sub-shelf; the default board lists a shelf's sub-shelves as drop rows, every branch of the tree takes a record | accepted |
| [0268](0268-play-shelf-name-opens.md) | Play → Which shelf: the name of a shelf, sub-shelf, tree branch or sub-shelf row is a link to its page; a drag from the name still moves the shelf | accepted |
| [0269](0269-shelves-shop-preview.md) | TEMPORARY: /shelves/ in the shop shows one view of Which shelf as categories (tree in the side column, a page per shelf with the open one as a removable chip); the admin keeps it updated by itself | accepted, temporary |
| [0270](0270-shelves-preview-header-tab.md) | TEMPORARY: the shelves preview starts with the site's collection cards and has a tab "Shelves" in the header next to Bargain crate while a view is sent; the search field narrows below 1100 | 2026-12-25 |
| [0271](0271-menu-nested-shelves.md) | Mobile menu: "Browse shelves" opens the shelves as nested levels (menu layer with back), each level starting with View all | 2026-12-25 |
| [0272](0272-lock-screen-player.md) | Lock screen / Now Playing: the record cover (800/400/200 copies) and previous / next sample instead of ±15 s skip; "previous" restarts the sample after 3 s | accepted |
| [0273](0273-player-shuffle.md) | Player: a shuffle button after Next, only for a "Play all" queue; on, the rest of the queue (and the lock screen previous / next) plays in random order; icon temporary until drawn in Figma | accepted |
| [0274](0274-shelf-kind.md) | Which shelf: every shelf is a container, a genre (default) or a tag; chips in the admin (support-1 / support-2), the shop tree keeps them all nested | 2026-12-25 |
| [0275](0275-settings-shelves-view.md) | TEMPORARY: Settings → Shelves in the shop, a select (None + the views of Which shelf) that chooses the view the shop shows, applied at once | 2026-12-25 |
| [0276](0276-shelves-preview-tag-colour.md) | TEMPORARY: in the shop's shelves preview a tag shelf is on surface/support-2 (tree entry and open chip) | 2026-12-25 |
| [0277](0277-shelves-preview-mobile-row.md) | TEMPORARY: on mobile the shelves preview has no tree on the page; one level of it is a row of tags that scrolls sideways (first level, then the open shelf's sub-shelves); the open shelf's title is hidden | 2026-12-25 |
| [0278](0278-tag-kind-colour.md) | `Tag` kind: a genre is on surface/support-1, one of the shop's tags on surface/support-2, everywhere a record's genres and tags show (cards, PDP, home links, shelves) | 2026-12-25 |
| [0279](0279-shelves-row-all-chip-size.md) | TEMPORARY: the mobile row of the shelves preview holds every shelf (tree order, not nested), tags at the size of the open-shelf chip (44) without the ×; replaces one level at a time of 0277 | 2026-12-25 |
| [0280](0280-shelves-preview-send-on-hide.md) | TEMPORARY: Which shelf sends a waiting change to the shop also when the tab is hidden or closed, not only after a minute or on leaving the page | 2026-12-26 |
| [0281](0281-move-shelf-whole.md) | Which shelf: a shelf, sub-shelf or tree branch dragged onto another goes inside it whole (name, records, sub-shelves); Edit on every sub-shelf; "Move into" and "Merge into" are two controls | 2026-12-26 |
| [0282](0282-genre-families.md) | Genre families: a genre can contain other genres (`genres.parent_id`); its filter, links and collections also match the records of the genres inside it; a shelf can point at shop genres and tags | 2026-12-26 |
| [0283](0283-collection-records-by-hand.md) | Collections: single records added by hand next to the rules (`collections.release_ids`); in = rules OR by hand | 2026-12-26 |
| [0284](0284-apply-shelves-to-listings.md) | Which shelf: "Apply to listings" puts the shop genres and tags linked on a view's shelves on the records placed on them; genres replace, tags add; confirmation with counts | 2026-12-26 |
| [0285](0285-admin-playlists.md) | Admin → Playlists: playlists of clips (sample ids, `playlists` table, migration 0058), create, rename, duplicate, delete, reorder; tracks added from a search over every clip, reordered by drag, played with the shop Player in sequence | 2026-12-26 |
| [0286](0286-playlist-markers.md) | Playlist markers: times in the playlist's running time (`playlists.marker_seconds`, migration 0059), typed in minutes; a column beside the tracks shows where each starts and which markers fall in it | 2026-12-26 |
| [0287](0287-playlist-placeholders.md) | Playlist placeholders: empty timed slots (name + length) among the clips (`playlists.placeholders`, migration 0060); count in the total and for markers, skipped by the player | 2026-12-26 |
| [0288](0288-two-playlists-side-by-side.md) | Playlists: one playlist by default, or two side by side (`#playlists/<id>+<id>`), a select per column; one player for the page | 2026-12-26 |
| [0289](0289-ghost-markers.md) | Playlists: each marker also shows a ghost on the mixed running time (20 s of mix per track), plus the mixed total; derived, not stored | 2026-12-26 |
| [0290](0290-playlist-track-overrides.md) | Playlists: a "Plays for" override per clip (cassette mixtape), used for start times, total and markers; `playlists.play_seconds` | 2026-12-26 |
| [0291](0291-markers-inside-the-track.md) | Playlists: markers and ghosts drawn as a line across the track row at the share of the track where they fire | 2026-12-26 |
| [0292](0292-tag-interaction-states.md) | Tag as a link: `state` default / hover / pressed / focus; hover and pressed = a black overlay fill (tag/overlay/*) over the kind colour, focus = 2px inside ring tag/border/focus | 2026-12-27 |
| [0293](0293-pagination-page-building-block.md) | Pagination: page numbers = round building block `_pagination page` (dashed hover), not Button; the bar fills its column, items hug, space between auto (replaces "fluid" of 0179) | 2026-12-27 |
| [0294](0294-shelves-bound-to-genres.md) | Which shelf: a shelf is bound to its shop genre / tag by id; one name for both (rename either side), and on Apply to listings the genre families follow the tree | 2026-12-27 |
| [0295](0295-main-shelf-view.md) | Which shelf: one main view writes genres, genre families and the records' genres / tags by itself after each change; other views keep Apply to listings | 2026-12-27 |
| [0296](0296-nested-genres-in-filters.md) | PLP filters: genres inside a genre are indented under it (`filter children`), column and mobile layer | 2026-12-27 |
| [0314](0314-touch-header-slides-away.md) | Touch screens: header slides away animated on scroll down, no 1:1 follow | 2026-12-27 |
| [0324](0324-home-newsletter-position-setting.md) | Home mobile: newsletter after N records (admin → Settings), edge to edge | 2026-12-27 |
| [0326](0326-test-records-switch.md) | Settings (temporary): Toggle that shows or hides every Test import record in the shop, as a build filter | 2026-12-27 |
| [0327](0327-landscape-4x3-video.md) | 4:3 landscape record videos / images (1440×1080, label full height on its grooves, suffix `_4x3`): admin Format select, Scanner clip tick + Images tab, Rips Videos 4x3 / Photos 4x3 |
| [0331](0331-seo-foundation.md) | SEO: meta, Product JSON-LD (sold = SoldOut, still indexed), artist / label / genre pages indexable from 2 records, 404, sitemap, /grading/; hidden until launch | 2026-12-28 |
| [0333](0333-shelves-preview-removed.md) | The temporary Shelves preview leaves the shop (pages, header tab, menu levels, admin controls); Which shelf stays in admin | 2026-12-28 |
| [0332](0332-coming-soon-illustration.md) | Coming soon: illustration beside the intro (under it on mobile), logo type=mega-raster, new text and newsletter note; illustration never smoothed | 2026-12-28 |
| [0334](0334-sold-records-not-last.md) | Sold records keep their place in every PLP for now (amends 0174's sold last; flag `SOLD_LAST`) | 2026-12-28 |
| [0335](0335-listings-live-show-sold.md) | Listings → Live: "Show sold out" checkbox shows sold copies in their place so they can be ordered (`ListingsFilter` option) | 2026-12-28 |
| [0336](0336-remove-tile-gallery-counter.md) | Gallery counter ("1/3" on home tiles) removed from Figma and code; the next photo's peek is enough | 2026-12-28 |
| [0337](0337-home-shows-sold.md) | Home New in / Recent show sold records too, in the Live order; admin home rank counts them | 2026-12-28 |
| [0338](0338-sold-badge-on-photo.md) | "Sold out" / "Traded" badge top right on the record photo (cards, home tiles, PDP first photo; Figma `badge`, `product image` boolean); replaces 0086's "sold only in text" | 2026-12-28 |
| [0339](0339-trade-offer-you-get-you-give.md) | Trade offer: "You get" / "You give" heads with arrows, "You give" recap after sending, simpler copy (Notes, @ prefix, new introduction) | 2026-12-28 |
| [0340](0340-no-middle-dot.md) | No middle dot in any text: comma for lists, bar in page titles, colon for label: value, "- " in emails | 2026-12-28 |
| [0341](0341-scanner-videos-tab.md) | Scanner Videos tab (⌘4): clips in any order (A, A+B, B+A, C+A+B…), Format, Make video; A+B box out of Samples; Price/Info ⌘5 | accepted |
| [0342](0342-home-shelf-buttons-small-on-mobile.md) | Home: shelf head buttons small on mobile, as the PLP's (Button `sizeMobile`); desktop medium | 2026-12-28 |
| [0343](0343-step-number-circle.md) | Step: number in a 40 circle, title body/large, body body/small; How trading works texts by Gio; mobile drawn | 2026-12-28 |
| [0344](0344-trade-plp-how-link.md) | For trade: a How trading works collection card on top of the list, as wide as the list | 2026-12-28 |
| [0345](0345-trade-never-in-bag.md) | Trade copies never go in the bag: the grid tile shows Make an offer / its state; site.js refuses and removes trade ids | 2026-12-28 |
| [0346](0346-newsletter-sent-box.md) | Newsletter success answer in a surface/support-1 box, body/medium (all newsletter forms); errors stay plain | 2026-12-28 |
| [0347](0347-propose-a-trade.md) | Trade says "Propose a trade" (Send proposal, Proposal sent); money offers keep "Make an offer" | 2026-12-28 |
| [0348](0348-coming-soon-analytics.md) | Coming soon (highmuzik.com): PostHog cookieless like the shop, `site` = coming_soon on every event, newsletter_confirmed, no URL fragments sent | 2026-12-28 |
| [0349](0349-one-newsletter-note.md) | One newsletter note everywhere: "Stay tuned. I'll write to you when new records go up." + Privacy | 2026-12-29 |
| [0350](0350-no-data-download.md) | Account: no "Your data" block (no download, no line); data rights only in Privacy | 2026-12-29 |
| [0351](0351-newsletter-confirm-note.md) | Every newsletter note ends with "You'll get an email to confirm." before Privacy | 2026-12-29 |
| [0352](0352-one-grade-is-the-whole-record.md) | One media grade = the whole record; no "graded side by side" anywhere | 2026-12-29 |
| [0353](0353-transactional-email-voice.md) | Transactional emails: first person, subject "HIGHMUZIK: …", prices 25€, signed "Gio (HIGHMUZIK)"; Figma page Emails | 2026-12-29 |
| [0354](0354-order-shipped-email.md) | Mark as shipped emails the buyer (function order-shipped); Supabase Auth templates copied to supabase/templates | 2026-12-29 |
| [0355](0355-home-listen-from-admin.md) | Home Listen: SoundCloud links in admin → Content → Home (max 3 shown), our card until Play loads SoundCloud's player; mobile under View all for sale | 2026-12-29 |
| [0356](0356-content-tabs.md) | Admin Content in four tabs: Shop, About, Pages, Trade; tab in the address, editors go back to their tab | 2026-12-29 |
| [0357](0357-scanner-video-from-image-and-audio.md) | Scanner Videos tab: video from any 7" whole-record scan + audio file, label cut from the centre, audio untouched, one file per ticked shape | 2026-12-29 |
| [0358](0358-wantlist-privacy-and-primary-connect.md) | Check your wantlist: copy says only what the code guarantees (wantlist never reaches me, server only signs); no wantlist counts or match clicks in analytics; Connect Discogs primary large | 2026-12-30 |
| [0328](0328-scanner-a-b-video.md) | Scanner A+B video: First / Then / Format + Make A+B video in the Samples right column, made on request; shop name as the admin | accepted |
| [0330](0330-widescreen-16x9-video.md) | 16:9 video (1920×1080): label full height + grooves left and right, as 4:3; admin, server, Scanner, Images, A+B | accepted |
| [0329](0329-illustration-favicons-on-grey.md) | Favicons, apple-touch icons and account avatars = the illustration (`zanza logo`) on grey `accent`; live grey, staging `support-1`, admin negative; never the "HM" monogram again; supersedes the square-use part of 0183 / 0185 | 2026-12-28 |
| [0323](0323-home-newsletter-compact-mobile.md) | Home mobile: the green compact newsletter between the shelves | 2026-12-27 |
| [0322](0322-home-view-all-primary.md) | Home: "View all for sale" is a primary button (PDP's stays secondary) | 2026-12-27 |
| [0320](0320-home-illustration-above-mix.md) | Home: illustration above the mix again (pinned), the mix scrolls over it (order of 0319 swapped) | 2026-12-27 |
| [0319](0319-home-mix-over-pinned-illustration.md) | Home: mix on top of the side column, scrolling; illustration pinned under it; Promotion block removed (replaces 0316) | 2026-12-27 |
| [0318](0318-home-newsletter-docked.md) | Home: compact newsletter flush with the window's bottom left corner, margin + column wide (a try) | 2026-12-27 |
| [0317](0317-home-view-toggle-on-mobile.md) | Home: grid / list toggle on mobile too (amends 0126); on mobile the shelf head actions wrap under the title | 2026-12-27 |
| [0316](0316-home-promotion-block.md) | Home: Promotion block in the side column (title, mix, flyer), static in site.json (a try) | 2026-12-27 |
| [0315](0315-home-illustration-pinned.md) | Home: side illustration pinned to the window, never scrolls (replaces 0312) | 2026-12-27 |
| [0313](0313-plp-view-toggle.md) | Every PLP: grid \| list toggle left of the sort (desktop + mobile); small selects tappable on touch | 2026-12-27 |
| [0312](0312-home-illustration-sticky.md) | Home: side illustration sticky, mix and newsletter scroll over it (a try) | 2026-12-27 |
| [0311](0311-header-lofi-logo.md) | Header: the low-fi logo (Logo type=mega-raster, pixels upscaled nearest) (a try) | 2026-12-27 |
| [0310](0310-home-newsletter-sticky-and-card-tint.md) | Home: compact newsletter sticky bottom left; collection card hover = dashes + surface/hover (a try) | 2026-12-27 |
| [0309](0309-header-raster-logo.md) | Header: the raster variant of the logo (Logo type=raster, PNG as mask over currentColor) | 2026-12-27 |
| [0308](0308-compact-newsletter-on-support-1.md) | Compact newsletter: box on surface/support-1 without border, no outer padding (a try) | 2026-12-27 |
| [0307](0307-collection-card-dashed-hover.md) | Collection card: hover / pressed = dashed border [4,4] / [2,2] (0005), no background tint | 2026-12-27 |
| [0306](0306-home-side-illustration-compact-newsletter.md) | Home side column: decorative illustration, mix, compact newsletter (HomeNewsletter compact, FooterNewsletter stacked); dashed box mobile only (a try) | 2026-12-27 |
| [0305](0305-home-mix-column.md) | Home: Gio's SoundCloud mix in the first column, one tile column wide (a try; cookies to solve before launch) | 2026-12-27 |
| [0304](0304-home-collections-only-four-columns.md) | Home: collections are the entry points, no genres / tags column, 4 tiles per row on desktop (a try) | 2026-12-27 |
| [0303](0303-entity-field-show-all.md) | EntityField `showAll`: a short closed list opens in full on focus (home links field) | 2026-12-27 |
| [0302](0302-home-links-list-and-size.md) | Home genre links: picked in admin as a sortable list that saves at once; 44 high in the shop | 2026-12-27 |
| [0301](0301-shelf-kind-and-tie-agree.md) | Which shelf: a shelf tied to the other kind is repaired on open (kind wins); a tie edited by hand sets the kind | 2026-12-27 |
| [0300](0300-shelf-kind-moves-attribute.md) | Which shelf: a bound shelf changed Genre ↔ Tag turns its genre into a tag (or back) on every record; collections follow | 2026-12-27 |
| [0299](0299-hidden-genres-hide-shelves.md) | Shelves pages (temporary): a shelf bound to a hidden genre / tag is not shown, its sub-shelves move up | 2026-12-27 |
| [0298](0298-toggle.md) | Toggle: an on / off setting that applies at once (Figma `toggle`, DS `Toggle`); Attributes "In the shop" uses it, on phone rows too | 2026-12-27 |
| [0297](0297-hidden-genres-and-tags.md) | Attributes: each genre / tag shown or hidden in the shop (migration 0062); hover state on admin table rows | 2026-12-27 |
| [0359](0359-collections-browse-all-and-additive-rules.md) | Collections: Records column with In the collection / All records tabs and a checkbox per row (tick = add by hand, saved with Save); rules add up (OR between Years, Genres, Tags) | 2026-12-30 |
| [0360](0360-plp-grid-tiles-bottom-aligned.md) | PLP grid: tiles stretch to the tallest of the row, price row and button at the bottom so buttons line up | 2026-12-31 |
| [0361](0361-collections-on-home-toggle-in-list.md) | Collections: "On home" is a toggle in the list, applies at once (the edit page keeps its checkbox, saved with Save) | 2026-12-31 |
| [0362](0362-listen-youtube-mixcloud.md) | Home Listen also takes YouTube and Mixcloud links; click-to-load stays, each platform's player at its size | 2026-12-31 |
| [0363](0363-genre-tags-open-the-filter.md) | Genres add up: genre tags on cards and PDP open /sale/?genre= (not /genres/), a ticked genre ticks the genres inside it | 2026-12-31 |
| [0364](0364-players-cookie-banner.md) | Cookie banner for the home's players: after Load players they show at once on every visit; Cookie settings in the footer | 2026-12-31 |
| [0365](0365-generic-cookie-banner.md) | Cookie banner made generic (Cookies, Accept / Reject), a bar across the window on every page; Play without consent reopens it | 2026-12-31 |
| [0366](0366-cookie-pop-up.md) | Try: the cookie banner as a modal pop-up centered on the scrim, the site waits for Accept / Reject (Privacy page excepted) | 2026-12-31 |
| [0367](0367-dialog-padding-40.md) | Pop-ups: padding 40 on desktop (phones 16) | 2026-12-31 |
| [0368](0368-privacy-cookie-settings-button.md) | Privacy ends with a Cookie settings button that reopens the cookie pop-up | 2026-12-31 |
| [0369](0369-description-padding-bottom-4.md) | Record description: padding-bottom 4, so 8 to grading with the gap | 2027-01-01 |
| [0370](0370-text-area-grows.md) | Text areas grow with the text; listing Description is a text area | 2027-01-01 |
| [0371](0371-listings-presence-columns-and-bargain-switch.md) | Listings: yes/no chips for Description, Tags, Discogs; Live "Show bargain crate" | 2027-01-01 |
