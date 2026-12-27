/* apps/storefront/pages/shelves.js — TEMPORARY (decision 0269): the shop seen through one of Gio's shelf views of
   admin → Play → Which shelf, to judge a set of categories on the real shop before it becomes genres.
   - /shelves/: laid out as the home. Side = the whole tree of shelves, every level, indented, each a link. Main = one
     home shelf per shelf of the board, with the records under it.
   - /shelves/<shelf id>/: the "alternative PLP" of one shelf or sub-shelf. The same tree, the open one marked; above
     the records the open shelf as a removable chip (remove = back to /shelves/); the records under it, sub-shelves
     included.
   Both pages start with the site's collection cards, as the home. Grid | list as on the home (the same toggle and
   classes, scripts/site.js). The header has a tab "Shelves" next to Bargain crate while a view is sent.
   Data: site_texts `preview.shelves` = { name, at, list: [{ id, name, row, parent? }], placed: { <release id>: { shelf,
   sub? } } }, written by admin → Play → Which shelf → Edit views → "Show this view in the shop". Nothing saved = no page.
   A pure function: products in, React tree out. */
'use strict';
const React = require('react');
const Z = require('../../../packages/ui/components.js');
const SH = require('../../../packages/taxonomy/shelves.js');
const h = React.createElement;
const { SiteHeader, ProductCardFor } = require('./shell.js');
const { TileFor } = require('./home.js');

const KEY = 'preview.shelves';
const ROOT = '/shelves/';
const hrefOf = (url, id) => url(id ? `${ROOT}${id}/` : ROOT);

// what was saved → { name, store, placed } or null when there is nothing to show
function read(value, hidden) {
  if (!value || !Array.isArray(value.list) || !value.list.length) return null;
  const all = SH.clean({ n: value.n || 0, list: value.list });
  const { store, placed } = withoutHidden(all, value.placed || {}, hidden);
  return store.list.length ? { name: String(value.name || ''), store, placed } : null;
}
// Hidden in the shop (decision 0299): a shelf that stands only for hidden genres / tags (its ties, or its own name when
// it has none) is not shown. Its sub-shelves move up to the shelf it was in; the records put straight on it too
// (on a top shelf they are on no shelf any more: they stay in "all").
function withoutHidden(store, placed, hidden) {
  if (!hidden) return { store, placed };
  const gone = new Set(store.list.filter((s) => {
    const kind = SH.kindOf(s), links = SH.linksOf(s);
    if (kind === 'container') return false;
    return links.length ? links.every((l) => hidden.ids.has(l.id)) : hidden.names[kind].has(s.name.toLowerCase());
  }).map((s) => s.id));
  if (!gone.size) return { store, placed };
  const byId = new Map(store.list.map((s) => [s.id, s]));
  const up = (id) => { let p = id, n = 0; while (p && gone.has(p) && n++ < 50) p = (byId.get(p) || {}).parent; return p && byId.has(p) ? p : null; };   // nearest shown shelf, itself included
  const list = store.list.filter((s) => !gone.has(s.id)).map((s) => {
    const o = Object.assign({}, s), par = s.parent ? up(s.parent) : null;
    if (par) o.parent = par; else { delete o.parent; if (s.parent) o.row = (byId.get(topOf(byId, s.id)) || s).row; }
    return o;
  });
  const next = { n: store.n, list }, kept = new Map(list.map((s) => [s.id, s])), out = {};
  Object.keys(placed).forEach((r) => {
    const at = placed[r] || {}, node = up(at.sub && byId.has(at.sub) ? at.sub : at.shelf);
    if (!node) return;
    const top = topOf(kept, node);
    out[r] = top === node ? { shelf: top } : { shelf: top, sub: node };
  });
  return { store: next, placed: out };
}
function topOf(byId, id) { let p = id, n = 0; while (byId.get(p) && byId.get(p).parent && n++ < 50) p = byId.get(p).parent; return p; }
// the shelves of one level in the order of the board: row after row, left to right
const level = (store, parent) => SH.rows(store, parent).reduce((all, r) => all.concat(r), []);
// the shop's records under a shelf, everything below it included, in the shop's order
function recordsIn(view, products, id) {
  const ids = SH.on(view.store, view.placed, id, Object.keys(view.placed));
  const inside = new Set(ids);
  return products.filter((p) => inside.has(p.release.id || p.listing.slug));   // local JSON build: no release id, the example names listing slugs
}

// the tree as plain data for the mobile menu (SiteMenu in shell.js, decision 0271): [{ id, name, count, children }]
function menuTree(view, products) {
  const branch = (parent) => level(view.store, parent).map((s) =>
    ({ id: s.id, name: s.name, count: recordsIn(view, products, s.id).length, children: branch(s.id) }));
  return branch(null);
}

// the tree: every shelf a link (name + how many records the shop has under it), its sub-shelves indented under it
function Tree({ view, products, url, current }) {
  const branch = (parent) => {
    const list = level(view.store, parent);
    if (!list.length) return null;
    return h('ul', { className: 'shelves-tree__list' }, list.map((s) =>
      h('li', { key: s.id },
        h(Z.Tag, { size: 'large', href: hrefOf(url, s.id), className: 'shelves-tree__link', kind: SH.kindOf(s) === 'tag' ? 'tag' : undefined, 'aria-current': s.id === current ? 'page' : undefined },
          s.name, ' ', h('span', { className: 'shelves-tree__count' }, recordsIn(view, products, s.id).length)),
        branch(s.id))));
  };
  return h('nav', { className: 'shelves-tree', 'aria-label': 'Shelves' },
    branch(null),
    h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', href: hrefOf(url), 'aria-current': current ? undefined : 'page' }, 'All'));
}

// Mobile (decisions 0277, 0279): every genre shelf of the tree in one row that scrolls sideways, in the order of the tree
// (a shelf, then what is inside it), not indented; the open shelf is marked. Tags at the size of the open-shelf chip.
function Row({ view, products, url, open }) {
  const all = (parent) => level(view.store, parent).reduce((out, s) => out.concat([s], all(s.id)), []);
  const list = all(null).filter((s) => SH.kindOf(s) === 'genre');   // genres only: no tags, no containers (Gio 2026-12-25)
  if (!list.length) return null;
  return h('nav', { className: 'shelves-row', 'aria-label': 'Shelves', 'data-shelves-row': '' },
    h('ul', { className: 'shelves-row__list' }, list.map((s) =>
      h('li', { key: s.id },
        h(Z.Tag, { size: 'large', href: hrefOf(url, s.id), className: 'shelves-tree__link', kind: SH.kindOf(s) === 'tag' ? 'tag' : undefined, 'aria-current': open && s.id === open.id ? 'page' : undefined },
          s.name, ' ', h('span', { className: 'shelves-tree__count' }, recordsIn(view, products, s.id).length))))));
}

// the records of one shelf as a home shelf: head (title, count, Play all, grid | list), tiles and cards
function Records({ id, title, items, url, href, divider }) {
  const hasSamples = items.some((p) => (p.samples || []).some((s) => s.audio_url));
  const btn = (label, props) => h(Z.Button, Object.assign({ hierarchy: 'secondary' }, props), label);
  return h('section', { className: 'home-shelf', 'aria-labelledby': id, 'data-play-scope': '' },
    h(Z.SectionHead, { title: href ? h('a', { href, className: 'shelves-title' }, title) : title, titleId: id, meta: String(items.length), divider, actions: h(React.Fragment, null,
      hasSamples ? btn('Play all', { type: 'button', 'data-play-all': '' }) : null,
      h('div', { className: 'home-view-toggle' },
        h(Z.ViewToggle, { view: 'grid', 'data-home-toggle': 'list', 'aria-controls': 'home-main' }),
        h(Z.ViewToggle, { view: 'list', 'data-home-toggle': 'grid', 'aria-controls': 'home-main' }))) }),
    items.length ? null : h('p', { className: 'body-medium home-empty' }, 'No record of the shop here yet.'),
    h('div', { className: 'home-shelf__grid', 'data-home-view': 'grid' },
      items.map((product) => h(TileFor, { key: product.listing.slug, product, url }))),
    h('div', { className: 'home-shelf__list', 'data-home-view': 'list' },
      items.map((product) => h(ProductCardFor, { key: product.listing.slug, product, url, headingLevel: 3 }))));
}

// current = a shelf id (its page) or nothing (the start page)
function Shelves({ view, products, site, url, current, collections = [] }) {
  const open = current ? SH.find(view.store, current) : null;
  const path = open ? SH.label(view.store, open.id) : '';
  const openItems = open ? recordsIn(view, products, open.id) : [];
  return h('div', { className: 'hm-page' },
    h(SiteHeader, { site, url, section: 'shelves' }),
    h('main', { className: 'home-content shelves-content', 'data-view': 'grid' },
      h('h1', { className: 'hm-visually-hidden' }, open ? `${path} (${recordsIn(view, products, open.id).length})` : `Shelves: ${view.name}`),
      // the site's collections, as on the home (decision 0174): the cards set to "Show on the home"
      collections.length ? h(Z.HomeCollections, { className: 'home-collections shelves-collections', collections }) : null,
      open ? h('div', { className: 'shelves-active' },
        h(Z.ActiveFilter, { 'aria-label': 'Open shelf' }, [['medium', 'plp-chip--desktop'], ['large', 'plp-chip--mobile']].map(([size, cls]) =>
          h(Z.EntityChip, { key: size, label: path, size: size === 'large' ? 'large' : undefined, className: `plp-chip ${cls}`, 'data-kind': SH.kindOf(SH.find(view.store, current)),
            removeHref: hrefOf(url), removeLabel: `Close ${path}, show all shelves` })))) : null,
      // Mobile (decisions 0277, 0279): the tree is not on the page; a row of tags that scrolls sideways holds every shelf
      h(Row, { view, products, url, open }),
      h('div', { className: 'home-side' }, h(Tree, { view, products, url, current: open ? open.id : null })),
      h('div', { className: 'home-main', id: 'home-main', 'data-open': open ? '' : undefined },
        open
          ? h(Records, { id: 'shelf-records', title: open.name, items: openItems, url, divider: false })
          : level(view.store, null).map((s) => h(Records, { key: s.id, id: `shelf-${s.id}`, title: s.name, href: hrefOf(url, s.id), items: recordsIn(view, products, s.id), url })))));
}

module.exports = { Shelves, menuTree, read, KEY, ROOT, title: (view, id) => (id ? SH.label(view.store, id) : 'Shelves') };
