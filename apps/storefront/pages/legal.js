/* apps/storefront/pages/legal.js — the legal pages (decisions 0079, 0093, Figma page `Legal`): Privacy, Terms
   and Shipping (the footer's Info link; no Impressum or Withdrawal: Gio sells privately, decision 0093). The text lives in content/legal/<page>.md, so it can be edited (or
   replaced by a lawyer's / a generator's text) without touching code. Pure functions: data in, React tree out.
   The Markdown is a small, closed subset (no HTML passes through):
   - `# Title` (first line, the page h1) · `## Heading` · blank line = new block
   - a block of `- ` lines = bullet list, `1. ` lines = numbered list; any other block = a paragraph, its lines kept as
     lines (addresses)
   - inline: **bold**, [text](/path or https://…)
   - `{{legal.x}}` / `{{storeName}}` = a value from site.json; empty → its bracketed placeholder (PLACEHOLDERS below)
   - `{{shipping.countries}}` (alone in a block) = the served countries by zone, from the shipping config (decision 0075)
   - `{{#trade}}…{{/trade}}` = text about trade, inline or across blocks: dropped while trade is switched off (admin →
     Settings, decision 0102; site.tradeEnabled from build.js). Numbered headings (`## 10. …`) are renumbered after it
   - `[[TO FILL: …]]` = text Gio still has to write: shown as "[TO FILL: …]"
   - `[[p:value]]` = a PLACEHOLDER value chosen by Claude (Gio 2026-11-14: "metti dei placeholder"): shown as plain text,
     listed by the build and in _context/provisional-names.md → Pagine legali, to be confirmed or replaced by Gio */
'use strict';
const fs = require('fs');
const path = require('path');
const React = require('react');
const Z = require('../../../packages/ui/components.js');
const h = React.createElement;
const { SiteHeader } = require('./shell.js');

const PAGES = ['privacy', 'terms', 'shipping', 'grading'];   // grading: decision 0331 (the footer linked a 404)   // no Impressum: private seller, contact = /contact/ (decision 0093)
const PLACEHOLDERS = {
  'legal.name': '[Your full name]', 'legal.email': '[Contact email]', 'legal.updated': '[Date]'
};

const read = (page) => fs.readFileSync(path.join(__dirname, '../content/legal', `${page}.md`), 'utf8');
const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

// {{#flag}}…{{/flag}}: kept (markers removed) while the flag is on, dropped while it is off: trade, wantlist (0152).
const FLAGS = { trade: (site) => site.tradeEnabled !== false, wantlist: (site) => site.wantlistEnabled === true };
function sections(text, site) {
  const kept = text.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (m, flag, inner) => {
    if (!FLAGS[flag]) throw new Error(`legal: unknown flag {{#${flag}}}`);
    return FLAGS[flag](site) ? inner : '';
  }).replace(/\n{3,}/g, '\n\n');
  // a dropped numbered section leaves no gap: "## 1. …", "## 2. …" in order (only where the text numbers them)
  let n = 0;
  return kept.replace(/^## \d+\. /gm, () => `## ${++n}. `);
}

// {{key}} → site.json value or placeholder; collects what is still missing (the build prints it)
function fill(text, site, missing) {
  return sections(text, site).replace(/\{\{([\w.]+)\}\}/g, (m, key) => {
    if (key === 'shipping.countries') return m;   // a block, rendered by legalBody
    const v = get(site, key);
    if (v != null && String(v).trim() !== '') return String(v);
    missing.add(PLACEHOLDERS[key] || `[${key}]`);
    return PLACEHOLDERS[key] || `[${key}]`;
  }).replace(/\[\[p:([^\]]+)\]\]/g, (m, t) => { missing.add(`placeholder "${t}"`); return t; })
    .replace(/\[\[([^\]]+)\]\]/g, (m, t) => { missing.add(`[${t}]`); return `[${t}]`; });
}

// inline: **bold** and [text](href); a site path goes through url() (basePath)
function inline(text, url) {
  const out = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(h('strong', { key: i++ }, m[1]));
    else {
      const external = /^https?:\/\//.test(m[3]);
      out.push(h('a', { key: i++, href: external ? m[3] : url(m[3]), ...(external ? { rel: 'noopener' } : {}) }, m[2]));
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// the served countries, one line per zone ("EU: Austria, Belgium, …"); countries = data/shipping.js countries()
function countryList(shipping, countries) {
  const served = new Set(countries.map((c) => c.code));
  const names = new Map(countries.map((c) => [c.code, c.name]));
  const zones = ((shipping && shipping.zones) || [])
    .map((z) => ({ name: z.name, list: (z.countries || []).map((c) => String(c).toUpperCase()).filter((c) => served.has(c)) }))
    .filter((z) => z.list.length);
  if (!zones.length) return h('p', { className: 'body-medium' }, 'The countries are shown in the bag, under “Ship to”.');
  return h('ul', { className: 'legal-text__list body-medium' }, zones.map((z) => h('li', { key: z.name },
    h('strong', null, z.name), ': ', z.list.map((c) => names.get(c)).sort((a, b) => a.localeCompare(b, 'en')).join(', '))));
}

// Markdown (subset above) → { title, sections: [{ heading, blocks }] }; text before the first ## = an intro section
function parse(md) {
  const blocks = md.replace(/\r/g, '').trim().split(/\n\s*\n/);
  const title = blocks[0].startsWith('# ') ? blocks.shift().slice(2).trim() : '';
  const sections = [{ heading: null, blocks: [] }];
  for (const b of blocks) {
    if (b.startsWith('## ')) {
      const [head, ...rest] = b.split('\n');
      sections.push({ heading: head.slice(3).trim(), blocks: rest.length ? [rest.join('\n')] : [] });
    } else sections[sections.length - 1].blocks.push(b);
  }
  return { title, sections: sections.filter((s) => s.heading || s.blocks.length) };
}

function block(b, key, { url, shipping, countries }) {
  const lines = b.split('\n');
  if (b.trim() === '{{shipping.countries}}') return h(React.Fragment, { key }, countryList(shipping, countries));
  if (lines.every((l) => /^- /.test(l))) return h('ul', { key, className: 'legal-text__list body-medium' },
    lines.map((l, i) => h('li', { key: i }, inline(l.slice(2), url))));
  if (lines.every((l) => /^\d+\. /.test(l))) return h('ol', { key, className: 'legal-text__list body-medium' },
    lines.map((l, i) => h('li', { key: i }, inline(l.replace(/^\d+\. /, ''), url))));
  return h('p', { key, className: 'body-medium' },
    lines.flatMap((l, i) => (i ? [h('br', { key: `br${i}` }), ...inline(l, url)] : inline(l, url))));
}

// Figma `legal section`: heading (label-small) + text; Figma `legal content`: title, divider, sections
// `header` replaces the shop header (the coming-soon site has no shop to navigate to: build-coming-soon.js)
// `md` = the page text (the admin's sections joined back into Markdown, decision 0106); default = the file in content/legal
function legalPage(page, { site, url, shipping, countries, header, md }) {
  const missing = new Set();
  const { title, sections } = parse(fill(md || read(page), site, missing));
  const body = h('div', { className: 'hm-page' },
    header || h(SiteHeader, { site, url, current: page }),
    h('main', { className: 'legal-content' },
      h('h1', { className: 'legal-content__title body-large' }, title),
      h('div', { className: 'legal-text' }, h(Z.Divider),
        sections.map((s, i) => h('section', { key: i, className: 'legal-text__section', 'aria-labelledby': s.heading ? `legal-${i}` : undefined },
          s.heading ? h('h2', { id: `legal-${i}`, className: 'label-small' }, s.heading) : null,
          s.blocks.map((b, j) => block(b, j, { url, shipping, countries })))),
        // decision 0368: on the shop's Privacy, always (whatever text admin saved), the way back into the cookie
        // pop-up (scripts/site.js, data-cookie-settings): a yes is taken back with Reject. Not on the coming-soon site
        page === 'privacy' && !header ? h('div', { className: 'legal-text__cookies' },
          h(Z.Button, { hierarchy: 'secondary', type: 'button', 'data-cookie-settings': '' }, 'Cookie settings')) : null)));
  return { title, body, missing: [...missing] };
}

module.exports = { PAGES, legalPage, parse };
