/* apps/storefront/pages/plp.js — Product listing page of a section (Figma: PLP - desktop).
   A pure function: products in, React tree out. Filters (Figma: page `filters`, 2026-11-10) are built from the
   products of the page; scripts/site.js applies them in the browser (OR inside a block, AND between blocks,
   counts, URL, active filter row). Mobile (Figma 2026-11-10): the column is hidden; `PLP header` ("Filter (n)" + sort)
   opens `filters layer`, a full-screen native dialog with nested levels whose ticks are a draft until Apply. */
'use strict';
const React = require('react');
const Z = require('../../../packages/ui/components.js');
const Pages = require('../../../packages/pagination/pagination.js');
const h = React.createElement;
const { SECTION_LABEL, SiteHeader, ProductCardFor, SearchForm, labelRef, artistRefs } = require('./shell.js');
const { TileFor } = require('./home.js');

const FORMAT_ORDER = ['7"', '10"', '12"', 'LP', 'Tape'];
const decadeOf = (year) => (year ? `${Math.floor(year / 10) * 10}s` : null);

// facet → values of one product. Genre = Discogs styles (release.genres, 0048); Tags = the shop's own tags
// (release.tags, migration 0011). `key` is the URL parameter. The macro genre (release.macro_genre) is not shown.
const FACETS = [
  // a genre also counts the records of the genres inside it (genres_all, decision 0282)
  { key: 'genre', label: 'Genre', values: (p) => p.release.genres_all || p.release.genres || [], order: 'count' },
  { key: 'format', label: 'Format', values: (p) => (p.release.format ? [p.release.format] : []), order: 'format' },
  { key: 'decade', label: 'Decade', values: (p) => [decadeOf(p.release.year)].filter(Boolean), order: 'name' },
  { key: 'tag', label: 'Tags', values: (p) => p.release.tags || [], order: 'count' }
];
// filters with no list in the column (Gio 2026-11-10: not all labels always visible). Reached by a link
// (?label=…); while active it shows as a removable chip in the active filter row (one at a time: a new link replaces it).
// Values are entity slugs (label / artist), so a misspelt credit still matches; `refs` give the names.
const HIDDEN_FACETS = [
  { key: 'artist', label: 'Artist', refs: (p) => artistRefs(p.release) },
  // a label matches its whole family (decision 0238): ?label=xterminator also finds Exterminator and its other sublabels
  { key: 'label', label: 'Label', refs: (p) => { const l = labelRef(p.release); return l ? [l, ...(l.family || [])] : []; } }
].map((f) => Object.assign(f, { values: (p) => f.refs(p).map((r) => r.slug) }));
// slug → name of each hidden facet on the page (chip text)
function hiddenFacetsOf(products) {
  return HIDDEN_FACETS.map((f) => {
    const names = {};
    for (const p of products) for (const r of f.refs(p)) if (!names[r.slug]) names[r.slug] = r.name;
    return { key: f.key, label: f.label, names };
  });
}

// the options of each facet with their counts on the whole page; a facet with no options is not rendered
function facetsOf(products) {
  return FACETS.map((f) => {
    const counts = new Map();
    for (const p of products) for (const v of new Set(f.values(p))) counts.set(v, (counts.get(v) || 0) + 1);
    const options = [...counts.entries()].map(([value, count]) => ({ value, count }));
    const rank = (v) => { const i = FORMAT_ORDER.indexOf(v); return i === -1 ? FORMAT_ORDER.length : i; };
    options.sort((a, b) => f.order === 'count' ? b.count - a.count || a.value.localeCompare(b.value)
      : f.order === 'format' ? rank(a.value) - rank(b.value) || a.value.localeCompare(b.value)
      : a.value.localeCompare(b.value));
    return Object.assign({}, f, { options: f.key === 'genre' ? nested(options, products) : options });
  }).filter((f) => f.options.length);
}

// Genre families in the filter (decision 0296): a genre inside another is listed under it (`children`), each level in
// its own order by count. A genre whose parent is not on the page stays on the first level.
function nested(options, products) {
  const parent = {};
  for (const p of products) Object.assign(parent, p.release.genre_parents || {});
  const byValue = new Map(options.map((o) => [o.value, Object.assign({}, o, { children: [] })]));
  const top = [];
  for (const o of byValue.values()) {
    let up = byValue.get(parent[o.value]);
    for (let a = up, n = 0; a; a = byValue.get(parent[a.value])) if (a === o || ++n > 20) { up = null; break; }   // a loop: flat
    (up ? up.children : top).push(o);
  }
  return top;
}

// the options of a facet as `filter` rows; the genres inside a genre in `filter children` under it
const optionRows = (f, options) => options.map((o) => [
  h(Z.Filter, { key: o.value, name: f.key, value: o.value, label: optionLabel(f.key, o.value), count: o.count, 'data-facet-label': optionLabel(f.key, o.value) }),
  o.children && o.children.length ? h(Z.FilterChildren, { key: o.value + '/children' }, optionRows(f, o.children)) : null]);

// shown: 7”, as in Figma (curly double prime); the value stays as stored
const optionLabel = (key, v) => (key === 'format' ? v.replace(/"$/, '”') : v);

// Search (Figma page `Search`, 2026-11-12): what a query is matched against, normalised the same way as the query in
// scripts/site.js (searchWords): no accents, lower case, punctuation = space. Artist (entities too: an alias credit
// still finds the artist), title and track titles, label, catalogue number, genres, the shop's tags, and the producers
// from the Discogs credits with every spelling of their name (decision 0148; not shown on the page, only searched).
// Which credit roles are searchable: SEARCH_ROLES (Gio 2026-11-23: producers only; all roles are stored).
const searchWords = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const SEARCH_ROLES = /produc/i;   // Producer, Co-producer, Executive Producer, "Producer [Dub]"
function searchTextOf(p) {
  const r = p.release;
  const credits = (r.credits || []).filter((c) => SEARCH_ROLES.test(c.role))
    .flatMap((c) => [c.credit, c.artist.name, ...(c.artist.aliases || [])]);
  const tracks = (r.tracklist || []).map((t) => (typeof t === 'string' ? t : (t && t.title) || ''));
  const lines = (r.lines || []).flatMap((l) => [l.artist, l.title]);
  const parts = [r.name, r.artist, r.title, ...lines, ...artistRefs(r).map((a) => a.name), r.label,
    (labelRef(r) || {}).name, r.cat_no, ...(r.genres_all || r.genres || []), ...(r.tags || []), ...tracks, ...credits];
  return [...new Set(parts.map(searchWords).filter(Boolean))].join(' ');
}
// sold copies stay on the list (Gio 2026-11-12) behind "Show sold out", ticked by default
const SOLD_STATUSES = ['sold', 'traded'];
const isSold = (p) => SOLD_STATUSES.indexOf(p.listing.status) !== -1;
// Figma `filters` / `filters layer` (main level): the first row, a `filter` (content=label, state=active, no count).
// Not a facet: unticked = sold copies hidden (?sold=hide); it never counts as an applied filter (scripts/site.js).
// Hidden while the page has no sold copy (Gio 2026-11-23, decision 0161; Figma boolean `show sold out`): a build-time
// check, the shop rebuilds when a listing's sale state changes, so the tick comes back with the first sold record.
const ShowSold = () => h(Z.Filter, { name: 'sold', value: 'show', label: 'Show sold out', defaultChecked: true, 'data-show-sold': '' });
// Bargain crate (Gio 2026-11-27, decision 0201; Figma `filters` / `filters layer` boolean `show bargain crate`): the
// cheap records flagged in the admin live on /bargain-crate/; on every other PLP they are hidden until this row is
// ticked (?bargain=show). Unticked by default, never an applied filter; the row shows only when the page has one.
const isBargain = (p) => !!p.listing.bargain;
const ShowBargain = () => h(Z.Filter, { name: 'bargain', value: 'show', label: 'Show bargain crate', defaultChecked: false, 'data-show-bargain': '' });

// grid | list (Gio 2026-12-27, decision 0313): the home's ViewToggle, left of the sort, desktop and mobile. Both buttons
// are in the page, plp.css shows the one naming the other view; site.js flips .hm-page[data-plp-view] and remembers it.
const PlpViewToggle = () => [
  h(Z.ViewToggle, { key: 'grid', view: 'grid', size: 'small', 'data-plp-toggle': 'list', 'aria-controls': 'plp-list' }),
  h(Z.ViewToggle, { key: 'list', view: 'list', size: 'small', 'data-plp-toggle': 'grid', 'aria-controls': 'plp-list' })
];

function PlpFilters({ facets, hidden, sorts, showSold, showBargain }) {
  // Figma: `filters` > sort (Gio 2026-11-10: button hug, prefix "Sort:") + `filter block` per facet > `filter` (content=label, count)
  return h('aside', { className: 'plp-filters', 'aria-label': 'Filters', 'data-plp-filters': '',
    'data-hidden-facets': JSON.stringify(hidden) },
    h(Z.Filters, null,
      h('div', { className: 'plp-filters__tools' },
        PlpViewToggle(),
        h(Z.SelectButton, { prefix: 'Sort:', className: 'plp-filters__sort', 'aria-label': 'Sort', 'data-plp-sort': '', defaultValue: 'newest', options: sorts })),
      showSold ? h(ShowSold) : null,
      showBargain ? h(ShowBargain) : null,
      facets.map((f) => h(Z.FilterBlock, { key: f.key, label: f.label }, optionRows(f, f.options)))),
    // announces the result of a change ("12 records"); the empty state is not designed (design/open.md)
    h('p', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite', 'data-plp-status': '' }));
}

// Mobile filters (Figma `filters layer`, 2026-11-10): the same facets as the column, in a full-screen native dialog.
// Its checkboxes are a draft: site.js copies the column's state in when it opens and back on Apply.
function PlpLayer({ facets, showSold, showBargain }) {
  return h('dialog', { className: 'plp-layer', 'aria-label': 'Filter', tabIndex: -1, 'data-plp-layer': '' },
    h(Z.FiltersLayer, { level: 'main', title: 'Filter', applied: null, appliedLabel: 'Applied', applyCount: null },
      // level=main: one row per facet (value = its ticked options, written by site.js)
      showSold ? h('div', { className: 'plp-layer__sold', 'data-layer-sold': '' }, h(ShowSold)) : null,
      showBargain ? h('div', { className: 'plp-layer__sold', 'data-layer-sold': '' }, h(ShowBargain)) : null,
      h('div', { className: 'plp-layer__facets', 'data-layer-facets': '' },
        facets.map((f) => h(Z.FilterFacet, { key: f.key, label: f.label, 'data-facet': f.key, 'data-facet-label': f.label }))),
      // level=facet: the options of one facet; the bar title names it, so the legend is for screen readers only
      facets.map((f) => h(Z.FilterBlock, { key: f.key, label: f.label, hideLabel: true, hidden: true, 'data-facet-block': f.key }, optionRows(f, f.options)))),
    h('template', { 'data-layer-chip': '' }, h(Z.EntityChip, { label: '', size: 'large' })));
}

// sort (Figma `PLP header` → sort, `filters` → sort; native selects). Newest = the listing order of the page (newest
// published first). Option names are Claude's (Gio: list to decide, design/open.md); short so "Sort: …" reads well.
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Lowest price', section: 'sale' },
  { value: 'price-desc', label: 'Highest price', section: 'sale' }
];

// the Bargain crate is a page of sale records: the price sorts too
const sortsFor = (section) => SORTS.filter((o) => !o.section || o.section === (section === 'bargain' ? 'sale' : section));

// allProducts: every product with a page (also sold / reserved / trade), so a chip reached from any PDP shows the name.
// search (Figma page `Search`, 2026-11-12): the results page /search/?q=… — the same page with no section tab, the
// heading `search heading` ("N results for “q”", written by site.js), on mobile the `search field` under the header,
// and `search message` as the empty state (no results: hint + "Browse all records"; no query: the hint only).
// wantlist (Figma page `Wantlist`, decision 0152): /wantlist/ — first the connect view (the four steps that say what
// happens to the wantlist + "Connect Discogs"), then, once Discogs said yes, the same results page as Search: heading
// "N records from your wantlist" + "Disconnect Discogs", two groups (your pressing / other pressings). scripts/site.js
// (initWantlist) runs the check and marks each card's .plp-item with data-want="exact|other".
const WANTLIST_STEPS = [
  ['Connect Discogs', 'You\u2019re sent to Discogs and say yes. The shop only reads your wantlist, and only during this visit.'],
  ['Your browser compares', 'Your browser gets your wantlist from Discogs and compares it with the shop, on your device. Your wantlist never reaches me: I can\u2019t see it, and I can\u2019t see anything else on your Discogs.'],
  ['Nothing is kept', 'No account, no cookies, nothing saved. My server only signs each request to Discogs and keeps nothing. Close the tab and it\u2019s gone. You can also remove access on Discogs anytime.'],
  ['You see the matches', 'The records here that are on your wantlist: exact matches first, then other pressings of the same record. Only you see them.']
];
function WantlistTop({ site }) {
  return h('div', { className: 'wantlist-top', 'data-wantlist': '', 'data-endpoint': site.wantlist.endpoint },
    h('div', { className: 'wantlist-connect trade-content', 'data-wantlist-connect': '' },
      h('h1', { className: 'trade-content__title body-large' }, 'Check your wantlist'),
      h('div', { className: 'trade-col trade-col--steps' }, h(Z.Divider),
        h('ol', { className: 'trade-steps' }, WANTLIST_STEPS.map(([title, text], i) => h(Z.Step, { key: i, number: i + 1, title }, text)))),
      h('div', { className: 'trade-col trade-col--3' }, h(Z.Divider),
        h(Z.Button, { hierarchy: 'primary', size: 'large', type: 'button', className: 'wantlist-connect__cta', 'data-wantlist-start': '' }, 'Connect Discogs'),
        // not in Figma (design/open.md): Discogs refused or could not be reached
        h('p', { className: 'body-medium', role: 'alert', hidden: true, 'data-wantlist-error': '' }))),
    h('div', { className: 'wantlist-heading', hidden: true, 'data-wantlist-heading': '' },
      h('h1', { className: 'search-heading body-large', 'aria-live': 'polite', 'data-wantlist-title': '' }, 'Checking your wantlist\u2026'),
      h(Z.Button, { hierarchy: 'secondary', type: 'button', className: 'wantlist-heading__disconnect', 'data-wantlist-disconnect': '' }, 'Disconnect Discogs')));
}
// group heading = Figma `section head` (divider on top + title body/medium, as "More for sale" on the PDP; Gio 2026-11-23)
const groupHeading = (group, title) => h(Z.SectionHead, { className: 'wantlist-group', title, hidden: true, 'data-wantlist-group': group });

// every PLP (Gio 2026-11-24, decision 0174): the records for sale first, the sold ones at the end, each group in the
// listing order. Reserved copies are paused, not gone: they stay with the ones for sale. Stable, so the order inside
// each group is the one given.
// OFF for now (Gio 2026-12-28, decision 0334): sold records keep their place in the listing order. Turn SOLD_LAST back
// on here and in scripts/site.js (applySort) to restore it.
const SOLD_LAST = false;
const soldLast = (list) => SOLD_LAST ? list.filter((p) => !isSold(p)).concat(list.filter(isSold)) : list.slice();

// pagination (Gio 2026-11-24, decision 0179, Figma `pagination`): site.perPage records a page (admin → Settings →
// Records per page; 20 by default). Every card is in the HTML (filters, sort and search work on all of them, and search
// engines see every record); the build shows page 1, scripts/site.js shows the page in ?page= and re-draws the nav
// from the template (one item of each kind) after every change.
const PAGINATION_KINDS = ['previous', 'page', 'current', 'gap', 'next'].map((kind) => ({ kind, page: 1, devices: ['desktop', 'mobile'] }));
function PlpPagination({ count, perPage }) {
  const total = Pages.pageCount(count, perPage);
  return [
    h(Z.Pagination, { key: 'nav', className: 'plp-pagination', items: total > 1 ? Pages.items(1, total) : [], hidden: total <= 1,
      href: (n) => (n === 1 ? '?' : `?page=${n}`), 'data-plp-pagination': '' }),
    h('template', { key: 'tpl', 'data-pagination-template': '' }, h(Z.Pagination, { items: PAGINATION_KINDS }))
  ];
}

// collection (decisions 0174, 0178; Figma PLP - desktop / collection): /collections/<slug>/, the records that match its
// rules. The collection shows as a removable chip in the active filter row (→ /sale/); with no record, the zero-results
// message (Gio: the card stays on the home).
// An artist, label or genre page (decision 0331) is the same PLP: `collection` = { name, kind, heading }, kind names the
// chip's remove label, heading the page's h1 (screen readers and search engines).
function Plp({ section, products, allProducts = products, site, url, search = false, wantlist = false, collection = null }) {
  const perPage = (site && site.perPage) || Pages.DEFAULT_PER_PAGE;
  const facets = facetsOf(products);
  const showSold = products.some(isSold);
  // /bargain-crate/ (section 'bargain') holds only bargain records: no tick there
  const showBargain = section !== 'bargain' && products.some(isBargain);
  // page 1 as built: the records shown before site.js runs (bargain ones are hidden by default, decision 0201)
  let shownIndex = 0;
  const builtHidden = products.map((p) => (showBargain && isBargain(p)) || shownIndex++ >= perPage);
  const hint = 'Search by artist, title or label.';
  return h('div', { className: 'hm-page', 'data-plp-view': 'list', 'data-search-page': search ? '' : undefined, 'data-wantlist-page': wantlist ? '' : undefined },
    h(SiteHeader, { site, url, section: search || wantlist ? undefined : section, current: wantlist ? 'wantlist' : undefined }),
    wantlist ? h(WantlistTop, { site }) : null,
    search ? h('div', { className: 'search-top' },
      h(SearchForm, { url, id: 'site-search-page', className: 'search-field' }),
      h('h1', { className: 'search-heading body-large', 'data-search-title': '' }, 'Search'),
      h('div', { className: 'search-message', 'data-search-hint': '' }, h('p', { className: 'body-medium' }, hint))) : null,
    // a collection is an active filter (Gio 2026-11-24, decision 0178): its name as a chip in the row below, the
    // heading only for screen readers. Removing the chip = every record for sale (/sale/, site.js keeps the query).
    collection ? h('h1', { className: 'hm-visually-hidden' }, `${collection.heading || collection.name} (${products.length})`) : null,
    // Figma `active filter` (0041): in place of the breadcrumbs, the filter reached from a link (artist, label, genre,
    // tag) as a removable EntityChip, medium on desktop, large on mobile (plp.css shows one). Hidden until site.js fills it.
    h(Z.ActiveFilter, { hidden: !collection, 'data-plp-active': '' },
      collection ? [['medium', 'plp-chip--desktop'], ['large', 'plp-chip--mobile']].map(([size, cls]) =>
        h(Z.EntityChip, { key: size, label: collection.name, size: size === 'large' ? 'large' : undefined,
          className: `plp-chip ${cls}`, 'data-plp-fixed': '', removeHref: url('/sale/'),
          removeLabel: `Remove ${collection.kind || 'collection'} ${collection.name}, show all records` })) : null),
    h('template', { 'data-plp-chip': '' },
      h(Z.EntityChip, { label: '', className: 'plp-chip plp-chip--desktop' }),
      h(Z.EntityChip, { label: '', size: 'large', className: 'plp-chip plp-chip--mobile' })),
    // Figma `PLP header` (device=mobile, Gio 2026-11-10): mobile only (plp.css). "Filter" + applied count (site.js)
    h(Z.PlpHeader, { className: 'plp-header',
      filters: facets.length ? h(Z.Button, { hierarchy: 'secondary', size: 'small', 'aria-haspopup': 'dialog', 'data-plp-open': '' }, 'Filter') : h('span'),
      view: products.length ? PlpViewToggle() : null,
      sort: h(Z.SelectButton, { 'aria-label': 'Sort', 'data-plp-sort': '', defaultValue: 'newest',
        options: sortsFor(section) }) }),

    // Figma: `pdp content` (sic) — 12-col grid, gap gutter-small, padding-y small; filters cols 1–3, list cols 4–12
    h('div', { className: 'plp-content', 'data-search-results': search ? '' : undefined },
      facets.length ? h(PlpFilters, { facets, hidden: hiddenFacetsOf(allProducts), sorts: sortsFor(section), showSold, showBargain }) : null,
      h('main', { className: 'plp-list', id: 'plp-list', 'data-per-page': perPage },
        search || wantlist || collection ? null : h('h1', { className: 'plp-list__title' }, SECTION_LABEL[section]),
        // Gio 2026-12-28 (decision 0344): For trade opens with a collection card to How trading works, as wide as the list
        section === 'trade' ? h(Z.CollectionCard, { className: 'plp-list__how', href: url('/how-trading-works/'), label: 'How trading works' }) : null,
        wantlist ? groupHeading('exact', 'Exact matches') : null,
        wantlist ? groupHeading('other', 'Other pressings') : null,
        // no device: responsive card (desktop variant on PLP - desktop, mobile variant on PLP - mobile)
        products.map((product, i) => h('div', Object.assign({ key: product.listing.slug, className: 'plp-item',
          hidden: builtHidden[i] || undefined,   // page 1 as built; site.js takes over (filters, ?page=)
          'data-order': i, 'data-sold': isSold(product) ? '' : undefined, 'data-bargain': showBargain && isBargain(product) ? '' : undefined, 'data-price': product.listing.price ? product.listing.price.amount : undefined,
          'data-search': search ? searchTextOf(product) : undefined,
          // Discogs ids, matched against the visitor's wantlist in their browser (decision 0152)
          'data-release': wantlist && product.release.discogs_release_id ? product.release.discogs_release_id : undefined,
          'data-master': wantlist && product.release.discogs_master_id ? product.release.discogs_master_id : undefined },
          ...FACETS.concat(HIDDEN_FACETS).map((f) => ({ [`data-${f.key}`]: JSON.stringify([...new Set(f.values(product))]) }))),
          // both views of the record (0313): the card (list, as before) and the home's tile (grid); plp.css shows one
          h('div', { className: 'plp-item__list', 'data-plp-view-of': 'list' }, h(ProductCardFor, { product, url })),
          h('div', { className: 'plp-item__grid', 'data-plp-view-of': 'grid' }, h(TileFor, { product, url })))),
        wantlist
          ? h('div', { className: 'search-message plp-list__empty', hidden: true, 'data-plp-empty': '' },
            h('p', { className: 'body-medium', 'data-wantlist-empty': '' }, 'None of the records on your wantlist are here right now.'),
            h(Z.Button, { hierarchy: 'secondary', href: url('/sale/') }, 'Browse all records'))
        : search
          ? h('div', { className: 'search-message plp-list__empty', hidden: true, 'data-plp-empty': '' },
            h('p', { className: 'body-medium' }, 'Check the spelling.'),
            h(Z.Button, { hierarchy: 'secondary', href: url('/sale/') }, 'Browse all records'))
          : products.length
            ? h('p', { className: 'plp-list__empty body-medium', hidden: true, 'data-plp-empty': '' }, 'No records match these filters.')
            // a section with no copies yet (For trade at launch): said plainly, not designed (design/open.md)
            : collection
              ? h('div', { className: 'search-message plp-list__empty' },
                h('p', { className: 'body-medium' }, 'Nothing in this collection right now. Come back soon.'),
                h(Z.Button, { hierarchy: 'secondary', href: url('/sale/') }, 'Browse all records'))
            : h('p', { className: 'plp-list__empty body-medium' }, section === 'trade' ? 'Nothing up for trade right now. Come back soon.'
              : section === 'bargain' ? 'Nothing in the bargain crate right now. Come back soon.' : 'No records right now.'),
        products.length ? PlpPagination({ count: shownIndex, perPage }) : null),
      facets.length ? h(PlpLayer, { facets, showSold, showBargain }) : null)
  );
}

module.exports = { Plp, title: (section) => SECTION_LABEL[section], FACETS, HIDDEN_FACETS, facetsOf, searchTextOf, searchWords, isSold, isBargain, soldLast };
