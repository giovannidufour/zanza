/* apps/storefront/pages/home.js — the home page "/" (Figma page `Home`, Home v2, decision 0120; replaces 0085).
   A pure function: products in, React tree out. Sale only for now (Gio 2026-11-18: trade and personal info left out).
   - intro: the welcome line (admin → Content → Home) + "Subscribe to newsletter" → the newsletter box below
   - collections (decision 0174): the cards of admin → Collections set to "Show on the home", in Gio's order, full
     width under the intro; none → no row
   - no side column (decision 0304, Gio 2026-12-27: "alla fine i miei entry points sono i collections"): the genre and tag
     links of 0266 / 0302 are off the home; genresOf and Gio's saved list (`home.links`) stay, to bring them back
   - side (decision 0305, Listen 0355): the first column (3 of 12, desktop) holds a decorative illustration, Listen (the
     SoundCloud / YouTube / Mixcloud links of admin → Content → Home, click-to-load cards) and the compact newsletter (decision 0306); the main
     goes back to 9 columns, 3 tiles per row; mobile leaves the column out and shows Listen last
   - main (all 12 columns, 4 tiles per row on desktop, decision 0304): shelf "New in" = the first 12 sale records in Gio's order of admin → Listings → Live (sort_order,
     decision 0232; it was "This week", published in the last 7 days), the newsletter box, shelf "Recent" = the next 12
     in the same order (decision 0167).
   - under the last shelf: "View all for sale", full width → /sale/ (decision 0167)
   - each shelf head: Play all, the view toggle (grid | list; decision 0126, on mobile too since 0317), See all
   - mobile: one column; no view toggle, one full-width tile per row with its photos in a swipe gallery.
   Each shelf renders both views: tiles (grid) and the PDP product cards (list); home.css shows the one in
   .home-content[data-view], scripts/site.js flips it and remembers the choice. "Play all" queues only visible samples. */
'use strict';
const React = require('react');
const Z = require('../../../packages/ui/components.js');
const h = React.createElement;
const { SiteHeader, ProductCardFor, plpHref, textOf, imageOf, IMAGE_SIZES, IMAGE_MAX, productNameLinked, releaseInfoLinked,
  productHref, productName, formatPrice, sampleAttrs, isOffers, isUnpriced, priceText, photoBadge, TRADE_CARD_LABEL } = require('./shell.js');

const SHELF_COUNT = 12;   // New in: 3 rows of 4 tiles on desktop (decisions 0232, 0304)
const RECENT_COUNT = 12;  // Recent, Figma `home shelf` more records: 3 rows of 4 (decisions 0167, 0304)

// the links of the side column (off the home since decision 0304, kept to bring them back), each to the sale PLP filtered by it (genre → ?genre=, tag → ?tag=), only those with a
// record for sale (no link to an empty list).
// · picked (decision 0266): Gio's list of admin → Collections, [{ kind: 'genre' | 'tag', name }], in his order
// · none picked: automatic, every genre of the records for sale, A–Z (as before 0266)
function genresOf(products, url, picked = []) {
  const has = (kind, name) => products.some((p) => ((kind === 'tag' ? p.release.tags : p.release.genres_all || p.release.genres) || []).includes(name));
  if (picked.length) {
    return picked.filter((x) => has(x.kind, x.name)).map((x) => ({ label: x.name, href: plpHref(url, x.kind, x.name), kind: x.kind }));
  }
  const names = new Set();
  products.forEach((p) => (p.release.genres_all || p.release.genres || []).forEach((g) => names.add(g)));
  return [...names].sort((a, b) => a.localeCompare(b)).map((g) => ({ label: g, href: plpHref(url, 'genre', g) }));
}

// a record as a ProductTile: every photo (cover first), samples as in the card, Add to bag (site.js syncs it: In bag,
// (Reserved) Notify me, Sold out)
function TileFor({ product, url }) {
  const { listing, release, copy, samples } = product;
  const href = productHref(product, url);
  const photos = [release.cover].concat(copy.photos || []).filter(Boolean);
  return h(Z.ProductTile, {
    'data-listing-id': listing.id,
    'data-listing-status': listing.status,
    'data-listing-section': listing.section,
    badge: photoBadge(listing),   // decision 0338
    href,
    images: photos.map((src, i) => imageOf(product, src, url, { sizes: IMAGE_SIZES.tile, maxWidth: IMAGE_MAX.tile, alt: i === 0 ? productName(release) : '' })),
    title: productNameLinked(product, url, href),
    releaseInfo: releaseInfoLinked(release, url),
    'data-price-mode': isOffers(listing) ? 'offers' : undefined,
    price: priceText(listing),
    samples: samples.length ? samples.map((s, i) => h(Z.PlayerButton, Object.assign({
      key: s.track_position,
      'aria-label': `${productName(release)}, sample ${i + 1}: ${s.title}`
    }, sampleAttrs(product, s, url)), String(i + 1))) : null,
    // best offer (decision 0158): a link to the offer page instead of Add to bag; reserved, a button like any copy's that
    // site.js makes "(Reserved) Notify me" (0189)
    // trade (decision 0345): as the list card, a link to the offer page while available, else its state; never Add to bag
    action: listing.section === 'trade'
      ? (listing.status === 'available'
        ? h(Z.Button, { hierarchy: 'secondary', href: url(`/products/${listing.slug}/offer/`) }, TRADE_CARD_LABEL.available)
        : h(Z.Button, { hierarchy: 'secondary', disabled: true }, TRADE_CARD_LABEL[listing.status] || TRADE_CARD_LABEL.reserved))
      : isOffers(listing)
      ? (listing.status === 'available'
        ? h(Z.Button, { hierarchy: 'secondary', href: url(`/products/${listing.slug}/offer/`) }, 'Make an offer')
        : h(Z.Button, { hierarchy: 'secondary', 'data-add-to-bag': listing.id, 'data-listing-status': listing.status,
            'data-offer-href': url(`/products/${listing.slug}/offer/`), disabled: listing.status === 'sold' }, listing.status === 'sold' ? 'Sold out' : 'Make an offer'))
      : isUnpriced(listing) ? null   // no price yet (decision 0207)
      : h(Z.Button, { hierarchy: 'secondary', 'data-add-to-bag': listing.id, 'data-listing-status': listing.status }, 'Add to bag')
  });
}

function Shelf({ id, title, meta, items, url, divider, viewAll, insert }) {
  const hasSamples = items.some((p) => (p.samples || []).some((s) => s.audio_url));
  const btn = (label, props) => h(Z.Button, Object.assign({ hierarchy: 'secondary', sizeMobile: 'small' }, props), label);   // mobile: small, as the PLP (Gio 2026-12-28)
  return h('section', { className: 'home-shelf', 'aria-labelledby': id, 'data-play-scope': '' },
    h(Z.SectionHead, { title, titleId: id, meta, divider, actions: h(React.Fragment, null,
      hasSamples ? btn('Play all', { type: 'button', 'data-play-all': '' }) : null,
      // next to Play all (decision 0126): every shelf has one, all of them switch the whole page
      h('div', { className: 'home-view-toggle' },
        h(Z.ViewToggle, { view: 'grid', sizeMobile: 'small', 'data-home-toggle': 'list', 'aria-controls': 'home-main' }),
        h(Z.ViewToggle, { view: 'list', sizeMobile: 'small', 'data-home-toggle': 'grid', 'aria-controls': 'home-main' })),
      btn('See all', { href: url('/sale/') })) }),
    // insert = { at, node }: a block shown after the record `at` of this shelf (the mobile newsletter, decision 0324);
    // only one of the two views is visible, so it is rendered in both
    h('div', { className: 'home-shelf__grid', 'data-home-view': 'grid' },
      withInsert(items.map((product) => h(TileFor, { key: product.listing.slug, product, url })), insert, 'g')),
    h('div', { className: 'home-shelf__list', 'data-home-view': 'list' },
      withInsert(items.map((product) => h(ProductCardFor, { key: product.listing.slug, product, url, headingLevel: 3 })), insert, 'l')),
    // Figma `home shelf` → view all (decision 0167): the PDP's "View all for sale", full width under both views · primary on the home (decision 0322, Gio)
    viewAll ? h('div', { className: 'home-shelf__action' },
      h(Z.Button, { hierarchy: 'primary', size: 'large', href: url('/sale/') }, 'View all for sale')) : null);
}

function withInsert(nodes, insert, k) {
  if (!insert) return nodes;
  const out = nodes.slice();
  out.splice(insert.at, 0, h('div', { key: 'insert-' + k, className: 'home-shelf__insert' }, insert.node(k)));
  return out;
}

// decisions 0355, 0362: the home's Listen = one ListenCard per link of admin → Content → Home (SoundCloud, YouTube,
// Mixcloud; site.listen, built by data/listen.js with oEmbed titles): our card first, the platform's player only on Play
// (scripts/site.js)
const listenCards = (items, key) => items.map((l, i) => h(Z.ListenCard, { key: key + i, platform: l.platform, user: l.user, title: l.title, src: l.src }));

function Home({ products, site, url, collections = [], homeLinks = [], newsletterAfter = null, now = Date.now() }) {
  // the Bargain crate stays off the home (decision 0201): the curated part stays clean
  const sale = products.filter((p) => p.listing.section === 'sale' && !p.listing.bargain);
  // the shelves follow Gio's order of admin → Listings → Live (decision 0232, replaces 0129's "home stays by date"):
  // products arrive sorted by sort_order (byListingOrder), Live = available + reserved. Sold records too, in their place
  // (Gio 2026-12-28, decision 0337, as the PLPs since 0334): they read "Sold out"
  const onSale = sale.filter((p) => ['available', 'reserved', 'sold'].includes(p.listing.status));
  const newIn = onSale.slice(0, SHELF_COUNT);
  const recent = onSale.slice(SHELF_COUNT, SHELF_COUNT + RECENT_COUNT);
  const nl = site.newsletter || {};
  const intro = textOf(site, 'short.home', 'intro');
  // decision 0355: the side column (illustration, Listen, compact newsletter) is always there on desktop, also with no
  // link (then the illustration and the newsletter alone); replaces 0305's site.json homeMix.url
  const listen = site.listen || [];
  const mix = true;

  const note = ['Stay tuned. I’ll write to you when new records go up. You’ll get an email to confirm. ', h('a', { key: 'p', href: url('/privacy/') }, 'Privacy')];
  // with the mix column (0305) the dashed box between the shelves is for mobile only; desktop has the compact one in the
  // side (decision 0306)
  // decision 0323: on mobile that box is the green compact one too (Figma `home newsletter compact` placement=inline),
  // same place between the shelves
  // decision 0324: Gio sets after how many records it comes (admin → Settings, `newsletterAfter`; null = after New in);
  // `k` keeps the ids unique when the box is rendered in both views of a shelf (grid and list)
  const nlBox = (k) => h(Z.HomeNewsletter, { id: k && k !== 'g' ? 'newsletter-' + k : 'newsletter', compact: !!mix, className: mix ? 'home-newsletter home-newsletter--mobile' : 'home-newsletter' },
    h(Z.FooterNewsletter, { id: k ? 'home-newsletter-' + k : 'home-newsletter', layout: mix ? 'stacked' : undefined, action: nl.action, endpoint: nl.endpoint || undefined, label: 'Email', hideLabel: true, note }));
  const after = mix && newsletterAfter !== null ? Math.min(newsletterAfter, newIn.length + recent.length) : newIn.length;
  const inNewIn = nl.action && after < newIn.length ? { at: after, node: nlBox } : null;
  const inRecent = nl.action && after > newIn.length && after < newIn.length + recent.length ? { at: after - newIn.length, node: nlBox } : null;
  const newsletter = nl.action && !inNewIn && !inRecent ? nlBox('') : null;
  const sideNewsletter = mix && nl.action ? h(Z.HomeNewsletter, { id: 'newsletter-side', compact: true, className: 'home-side-newsletter' },
    h(Z.FooterNewsletter, { id: 'home-newsletter-side', layout: 'stacked', action: nl.action, endpoint: nl.endpoint || undefined, label: 'Email', hideLabel: true, note })) : null;

  return h('div', { className: 'hm-page' },
    h(SiteHeader, { site, url, current: 'home' }),
    h('main', { className: 'home-content', 'data-view': 'grid' },
      h('h1', { className: 'hm-visually-hidden' }, site.storeName),
      h('div', { className: 'home-intro' },
        h(Z.HomeIntro, null, intro, nl.action ? h(React.Fragment, null, ' ', h('a', { href: '#newsletter' }, 'Subscribe to newsletter')) : null)),
      collections.length ? h(Z.HomeCollections, { className: 'home-collections', collections }) : null,
      mix ? h('aside', { className: 'home-side home-mix' },
        // decision 0320 (Gio swapped 0319's order): the illustration on top, pinned in the window (0315); under it the
        // mix, which scrolls with the page and over the illustration
        // decorative (Gio 2026-12-27, Figma `zanza logo` in the side, multiply): no alt text
        h('div', { className: 'home-mix__backdrop' }, h('img', { className: 'home-mix__illustration', src: url('/assets/home-illustration.png'), alt: '', width: 186, height: 180 })),
        listen.length ? h('div', { className: 'home-listen home-mix__player' }, listenCards(listen, 'side-')) : null,
        sideNewsletter) : null,
      h('div', { className: mix ? 'home-main' : 'home-main home-main--full', id: 'home-main' },
        newIn.length ? h(Shelf, { id: 'home-new-in', title: 'New in', items: newIn, url, viewAll: !recent.length, insert: inNewIn }) : null,
        after <= newIn.length || !recent.length ? newsletter : null,
        recent.length ? h(Shelf, { id: 'home-recent', title: 'Recent', items: recent, url, viewAll: true, insert: inRecent }) : null,
        after > newIn.length && recent.length ? newsletter : null,
        !newIn.length ? h('p', { className: 'body-medium home-empty' }, 'No records right now.') : null,
        // decision 0355 (Gio 2026-12-29): on phones Listen comes last, under View all for sale; desktop has it in the side
        listen.length ? h('div', { className: 'home-listen home-listen--mobile' }, listenCards(listen, 'mobile-')) : null)));
}

module.exports = { Home, TileFor, genresOf, title: 'Reggae and dancehall vinyl records', SHELF_COUNT, RECENT_COUNT };
