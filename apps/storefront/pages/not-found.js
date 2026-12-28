/* apps/storefront/pages/not-found.js — the 404 page (decision 0331). Cloudflare Pages serves dist/404.html with status
   404 for any URL with no page (a removed listing, a typo). Same layout as the legal pages (legal.css): title,
   divider, one line, the ways back in. Figma: page `Legal` → `not found` (to draw, design/open.md).
   Its links are absolute paths: the page answers on any URL, at any depth. */
'use strict';
const React = require('react');
const Z = require('../../../packages/ui/components.js');
const h = React.createElement;
const { SiteHeader } = require('./shell.js');

const title = 'Page not found';

function NotFound({ site, url }) {
  return h('div', { className: 'hm-page' },
    h(SiteHeader, { site, url }),
    h('main', { className: 'legal-content' },
      h('h1', { className: 'legal-content__title body-large' }, title),
      h('div', { className: 'legal-text' }, h(Z.Divider),
        h('section', { className: 'legal-text__section' },
          h('p', { className: 'body-medium' }, 'This page is not here. If you were looking for a record, it may have left the shop: try the search above, or browse what is for sale.'),
          h(Z.Button, { hierarchy: 'secondary', href: url('/sale/') }, 'Browse all records')))));
}

module.exports = { NotFound, title };
