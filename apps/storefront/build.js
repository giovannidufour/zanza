/* apps/storefront/build.js — static build.
   products (Supabase, or content/products/*.json: see data/products.js) → dist/products/<slug>/index.html,
   dist/index.html (home), dist/sale/index.html (PLP), dist/collections/<slug>/index.html (collection PLPs, 0174), dist/search/index.html (search results), dist/bag/index.html (bag), dist/checkout/thanks/index.html (after Stripe Checkout), dist/account/{,order/,details/}index.html (customer account), dist/<legal page>/index.html (content/legal/*.md) (+ css, fonts, assets). `--source=json` forces the local JSON.
   Upload the whole `dist/` folder to the web root. Run: npm run build
   Cloudflare Pages: `npm run build:pages` (= --target=pages --source=supabase: root basePath, never the local JSON). */
'use strict';
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '../..');
const UI = path.join(ROOT, 'packages/ui');
const APP = __dirname;
// `--target=pages` (Cloudflare Pages) overrides site.json with site.json → targets.pages (e.g. basePath '' = web root)
const targetArg = (process.argv.find(a => a.startsWith('--target=')) || '').split('=')[1];
const siteFile = JSON.parse(fs.readFileSync(path.join(APP, 'site.json'), 'utf8'));
if (targetArg && !(siteFile.targets || {})[targetArg]) throw new Error(`site.json has no targets.${targetArg}`);
const site = Object.assign({}, siteFile, targetArg ? siteFile.targets[targetArg] : {});
// `--noindex=off`: build the shop as it will be at launch (canonical, sitemap, open robots.txt) for a local check only
const noindexArg = (process.argv.find(a => a.startsWith('--noindex=')) || '').split('=')[1];
if (noindexArg) site.noindex = noindexArg !== 'off';
// dist/<outputDir>/ is the folder to upload; basePath is where it will live on the domain ('' = web root)
const BASE = (site.basePath || '').replace(/\/$/, '');
const DIST = path.join(APP, 'dist', site.outputDir || '');
const url = (p) => (/^https?:\/\//.test(p) ? p : BASE + p);   // absolute URLs pass through
// cache-busting: a short content hash on every stylesheet link, so a redeploy never serves a stale CSS
const hashOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
// custom media (`@media (--mobile)`) are expanded from tokens.json → breakpoint: one value, one place
const { expandMedia } = require(path.join(UI, 'media.js'));
// dist CSS ships without comments: lighter, and pure ASCII (the host's FTP rejected components.css with 451,
// likely because of the non-ASCII box-drawing characters in its comments). Sources keep their comments.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n+/g, '\n').trim() + '\n';
const readCss = (f) => stripComments(expandMedia(fs.readFileSync(f, 'utf8')));
const css = {
  fonts: readCss(path.join(APP, 'fonts.css')),
  tokens: readCss(path.join(UI, 'tokens.css')),
  components: readCss(path.join(UI, 'components.css')),
  base: readCss(path.join(APP, 'base.css')),
  pdp: readCss(path.join(APP, 'pdp.css')),
  plp: readCss(path.join(APP, 'plp.css')),
  bag: readCss(path.join(APP, 'bag.css')),
  trade: readCss(path.join(APP, 'trade.css')),
  legal: readCss(path.join(APP, 'legal.css')),
  home: readCss(path.join(APP, 'home.css')),
  account: readCss(path.join(APP, 'account.css'))
};
// one stylesheet for the whole shop (decision 0331): the sources stay separate, the page loads a single render-blocking
// file instead of eleven (faster first paint, a Core Web Vitals signal). Same order as the eleven links had.
const siteCss = Object.values(css).join('\n');
const siteCssHref = url(`/css/site.css?v=${hashOf(siteCss)}`);
const siteJs = fs.readFileSync(path.join(APP, 'scripts/site.js'));
const siteJsHref = url(`/js/site.js?v=${hashOf(siteJs)}`);
// customer account (decision 0101): sign-in and orders, on every page (the menu shows the signed-in email)
const accountJs = fs.readFileSync(path.join(APP, 'scripts/account.js'));
const accountJsHref = url(`/js/account.js?v=${hashOf(accountJs)}`);
// toast behaviour (decision 0049): the same file as the admin, straight from packages/ui
const toastJs = fs.readFileSync(path.join(UI, 'toast.js'));
const toastJsHref = url(`/js/toast.js?v=${hashOf(toastJs)}`);
// shipping estimate (decision 0057): the same file as the admin and create-checkout, straight from packages/shipping
const shippingJs = fs.readFileSync(path.join(ROOT, 'packages/shipping/shipping.js'));
const shippingJsHref = url(`/js/shipping.js?v=${hashOf(shippingJs)}`);
// which page numbers the PLP pagination shows (decision 0179): the same file as pages/plp.js, re-drawn by site.js
const paginationJs = fs.readFileSync(path.join(ROOT, 'packages/pagination/pagination.js'));
const paginationJsHref = url(`/js/pagination.js?v=${hashOf(paginationJs)}`);
// newsletter signup + confirm page (decision 0103): the same file as the coming-soon page
const newsletterJs = fs.readFileSync(path.join(APP, 'scripts/newsletter.js'));
const newsletterJsHref = url(`/js/newsletter.js?v=${hashOf(newsletterJs)}`);
// analytics (decision 0131): PostHog EU, cookieless, no recordings; only when site.json → analytics.key is set.
// posthog-js (array build, pinned in package.json) is served from our own domain; scripts/analytics.js starts it.
const analytics = site.analytics && site.analytics.key ? site.analytics : null;
const posthogJs = analytics ? fs.readFileSync(require.resolve('posthog-js/dist/array.js')) : null;
const analyticsJs = analytics ? fs.readFileSync(path.join(APP, 'scripts/analytics.js')) : null;
const analyticsTags = analytics ? [
  `<script>window.HighmuzikAnalyticsConfig=${JSON.stringify({ key: analytics.key, host: analytics.host })}</script>`,
  `<script src="${url(`/js/posthog.js?v=${hashOf(posthogJs)}`)}" defer></script>`,
  `<script src="${url(`/js/analytics.js?v=${hashOf(analyticsJs)}`)}" defer></script>`
].join('\n') + '\n' : '';
const { Pdp, title } = require('./pages/pdp.js');
const Plp = require('./pages/plp.js');
const Bag = require('./pages/bag.js');
const Checkout = require('./pages/checkout.js');
const Trade = require('./pages/trade.js');
const Offer = require('./pages/offer.js');
const Legal = require('./pages/legal.js');
const ContactPage = require('./pages/contact.js');
const Newsletter = require('./pages/newsletter.js');
const Home = require('./pages/home.js');
const { loadListen } = require('./data/listen.js');
const Account = require('./pages/account.js');
const NotFound = require('./pages/not-found.js');
const Z = require(path.join(UI, 'components.js'));

// the site player: one per page, outside .hm-page, so the soft navigation in site.js keeps it (and the audio) alive.
// Empty and closed at load; site.js fills it when a sample is played.
const playerHtml = renderToStaticMarkup(React.createElement(Z.Player, {
  className: 'site-player',
  sampleTitle: '',
  productName: '',
  actions: React.createElement(React.Fragment, null,
    React.createElement(Z.Button, { hierarchy: 'secondary', size: 'small', className: 'site-player__add' }, 'Add to bag'),
    React.createElement(Z.Button, { hierarchy: 'secondary', size: 'small', className: 'site-player__view', href: url('/') }, 'View'))
}));

// the toast region (decision 0049): one per page, outside .hm-page like the player, so a toast survives soft navigation
const toastRegionHtml = renderToStaticMarkup(React.createElement(Z.ToastRegion, { className: 'site-toasts' }));

// "Notify me" on a reserved copy (proposal, design/open.md; migration 0016): one dialog per page, outside .hm-page like
// the toasts; scripts/site.js opens it from any Reserved button with that copy's id and sends the email to Supabase
const notifyDialogHtml = renderToStaticMarkup(React.createElement(Z.Dialog, {
  open: false, className: 'site-notify', 'data-notify-dialog': '', title: 'Reserved', confirmLabel: 'Notify me',
  onConfirm: () => {}, onCancel: () => {},
  field: React.createElement(Z.Input, { label: 'Email', type: 'email', name: 'email', autoComplete: 'email', required: true,
    placeholder: 'name@example.com', supportText: 'One email, only for this record. Then we delete your address.', 'data-notify-email': '' })
}, 'Someone is checking out this record. If they don\u2019t buy it, it\u2019s back within 30 minutes. Leave your email and we\u2019ll tell you.'));

// the newsletter dialog (Figma `newsletter dialog`, decision 0121): once per page, outside .hm-page like the other
// dialogs; scripts/site.js opens it from any link or button that points to the newsletter (href …#newsletter or
// data-newsletter-open). No signup configured = no dialog, and those links fall back to the page's own box.
const newsletterDialogHtml = () => {
  const nl = site.newsletter || {};
  if (!nl.action) return '';
  return renderToStaticMarkup(React.createElement(Z.NewsletterDialog, { id: 'newsletter-dialog', 'data-newsletter-dialog': '' },
    React.createElement(Z.FooterNewsletter, { id: 'newsletter-dialog-form', action: nl.action, endpoint: nl.endpoint || undefined, label: 'Email', hideLabel: true,
      note: ['You’ll get an email to confirm. ', React.createElement('a', { key: 'p', href: url('/privacy/') }, 'Privacy')] })));
};

// the tick of "In bag" (decision 0058): scripts/site.js clones it into the Button's leading icon slot
const tickTemplate = `<template id="hm-icon-tick">${renderToStaticMarkup(React.createElement('span', { className: 'hm-button__icon', 'aria-hidden': 'true' }, React.createElement(Z.TickLargeThinIcon)))}</template>`;
// the envelope of "(Reserved) Notify me" (copy held by a checkout, decision 0065): trailing slot, cloned by scripts/site.js
const envelopeTemplate = `<template id="hm-icon-envelope">${renderToStaticMarkup(React.createElement('span', { className: 'hm-button__icon', 'aria-hidden': 'true' }, React.createElement(Z.EnvelopeIcon)))}</template>`;
// live status (_context/backend.md → Stato dal vivo): with Supabase as the source, the page carries the project URL and
// the publishable key (public by design, read-only through RLS) so scripts/site.js can read listing_availability
let liveMeta = '';


// the site footer (decision 0076): the same on every shop page, the last child of .hm-page (after <main>), so the soft
// navigation in site.js swaps it with the page. Rendered once here instead of in every page module.
// Rendered on first use, once the settings are loaded (the footer follows the trade switch).
// newsletter: false = the footer without its signup (the home has its own, decision 0120)
const footerCache = {};
const footerHtml = (newsletter = true) => footerCache[newsletter] || (footerCache[newsletter] = renderToStaticMarkup(React.createElement(require('./pages/shell.js').SiteFooter, { site, url, newsletter })));
const withFooter = (body, newsletter) => (body.startsWith('<div class="hm-page"') && body.endsWith('</div>') ? body.slice(0, -6) + footerHtml(newsletter) + '</div>' : body);

// Favicon = the logo illustration on grey (decision 0329; environments from 0127, Figma component `favicon` on page
// assets): live = grey ground, staging = support-1 green, admin = negative. One build serves both hosts (the same Pages
// deployment answers on staging.highmuzik.com, the pages.dev URLs and, at launch, highmuzik.com), so the choice is
// made in the browser: the HTML carries the live icon (what crawlers and no-JS clients see) and a one-line script
// switches to the staging icon on any host not listed in site.json → liveHosts.
const faviconFiles = (env) => ({ svg: `/assets/favicon-${env}.svg`, png: `/assets/favicon-${env}-32.png`, touch: `/assets/apple-touch-icon-${env}.png` });
const faviconLive = faviconFiles('live');
const faviconStaging = faviconFiles('staging');
const faviconLinks = [
  `<link rel="icon" href="${url(faviconLive.svg)}" type="image/svg+xml" data-favicon="svg">`,
  `<link rel="icon" href="${url(faviconLive.png)}" type="image/png" sizes="32x32" data-favicon="png">`,
  `<link rel="apple-touch-icon" href="${url(faviconLive.touch)}" data-favicon="touch">`,
  `<script>if(${JSON.stringify(site.liveHosts || [])}.indexOf(location.hostname)<0){var f=${JSON.stringify({ svg: url(faviconStaging.svg), png: url(faviconStaging.png), touch: url(faviconStaging.touch) })};document.querySelectorAll('link[data-favicon]').forEach(function(l){l.href=f[l.dataset.favicon]})}</script>`
].join('\n');

// template: the page type analytics groups by (decision 0131), written on .hm-page so soft navigation carries it
const withTemplate = (body, template) => body.replace('<div class="hm-page"', `<div class="hm-page" data-template="${template}"`);
// SEO (decision 0331): description, canonical, robots, Open Graph and JSON-LD of each page (pages/seo.js). path = the
// page's path on the site ('/sale/'); every indexable page with a path goes in the sitemap (written only when live).
const SEO = require('./pages/seo.js').create(site);
const { clip, ENTITY_MIN_RECORDS } = require('./pages/seo.js');
const { productName, slugText } = require('./pages/shell.js');
const sitemapEntries = [];
function page({ title: t, body, footerNewsletter = true, template, path: pagePath, description, robots, image, images, type, jsonLd, lastmod }) {
  if (!template) throw new Error(`page "${t}" has no analytics template`);
  const seoHead = SEO.head({ title: `${t} | ${site.storeName}`, description, path: pagePath, template, robots, image, type, jsonLd });
  if (pagePath && SEO.indexable({ template, robots })) sitemapEntries.push({ path: pagePath, lastmod, images });
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(t)} | ${escape(site.storeName)}</title>
${seoHead}${faviconLinks}
<link rel="stylesheet" href="${siteCssHref}">
<script src="${toastJsHref}" defer></script>
<script src="${shippingJsHref}" defer></script>
<script src="${paginationJsHref}" defer></script>
<script src="${accountJsHref}" defer></script>
${analyticsTags}<script src="${siteJsHref}" defer></script>
<script src="${newsletterJsHref}" defer></script>
${liveMeta}</head>
<body>
${withFooter(withTemplate(body, template), footerNewsletter)}
${playerHtml}
${toastRegionHtml}
${notifyDialogHtml}
${newsletterDialogHtml()}
${tickTemplate}
${envelopeTemplate}
</body>
</html>
`;
}
// a page written at rel ('products/x/index.html'), its path ('/products/x/') known to the SEO tags
const pathOf = (rel) => '/' + rel.replace(/index\.html$/, '');
const writePage = (rel, opts) => write(rel, page(Object.assign({ path: pathOf(rel) }, opts)));
function escape(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function write(rel, content) {
  const f = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  console.log('  ' + rel);
}

// products, in listing order
const { loadProducts, loadSettings, loadTexts, loadCollections, loadHomeLinks, readEnv, testRecordsHidden } = require('./data/products.js');
const CollectionRules = require('../../packages/collections/collections.js');
const shippingData = require('./data/shipping.js');
const sourceArg = (process.argv.find(a => a.startsWith('--source=')) || '').split('=')[1];
const tradeArg = (process.argv.find(a => a.startsWith('--trade=')) || '').split('=')[1];   // on | off: try the shop either way
const identityArg = (process.argv.find(a => a.startsWith('--identity=')) || '').split('=')[1];   // on | off: the same for Who I am
const wantlistArg = (process.argv.find(a => a.startsWith('--wantlist=')) || '').split('=')[1];   // on | off: Check your wantlist
const Content = require('../../packages/content/content.js');

async function main() {
// test shop (`--target=test`, _context/test-shop.md): its own Supabase project, never staging's
if (site.testShop) pointAtTestProject();
const loaded = await loadProducts(site, { source: sourceArg });
const source = loaded.source;
// the trade switch (admin → Settings, migration 0023, decision 0102): off = no trade anywhere. The pages read
// site.tradeEnabled; the trade copies leave the build here (Supabase already hides them while trade is off: RLS)
// Who I am (migration 0025, decision 0106): off = the Store profile and no trace of Gio; trade is off with it
const settings = await loadSettings({ source, trade: tradeArg, identity: identityArg, wantlist: wantlistArg });
site.tradeEnabled = settings.tradeEnabled;
site.identityEnabled = settings.identityEnabled;
// Check your wantlist (migration 0033, decision 0152): off = no /wantlist/ page, no link, no Privacy line
site.wantlistEnabled = settings.wantlistEnabled && !!(site.wantlist && site.wantlist.endpoint);
// Records per page of every PLP (admin → Settings, migration 0039, decision 0179)
// `--per-page=5` overrides it for a local check
const perPageArg = parseInt((process.argv.find(a => a.startsWith('--per-page=')) || '').split('=')[1], 10);
site.perPage = perPageArg > 0 ? perPageArg : settings.perPage;
// the texts Gio edits in the admin (page Content, decision 0106): saved rows over today's texts (the defaults: site.json →
// owner, content/legal/*.md, packages/content). The pages read site.texts; `owner` keeps its old shape (Profile, or
// while Who I am is off only the Store profile's about + links: no name, no profiles).
const legalMd = Object.fromEntries(Legal.PAGES.map((p) => [p, fs.readFileSync(path.join(APP, 'content/legal', `${p}.md`), 'utf8')]));
const textRows = await loadTexts({ source });
const resolved = Content.resolve(Content.defaults({ owner: siteFile.owner, legal: legalMd }), textRows);
site.texts = resolved.texts;
site.pageTitles = Content.pageTitles(legalMd);
const store = site.texts.store_profile;
site.owner = site.identityEnabled ? Content.ownerFromProfile(site.texts.profile) : { bio: store.about, links: store.links || [] };
if (resolved.updated['page.privacy']) site.legal = Object.assign({}, site.legal, { updated: String(resolved.updated['page.privacy']).slice(0, 10) });
console.log(`texts: ${Object.keys(resolved.updated).length} saved in the admin · who I am ${site.identityEnabled ? 'on' : 'off'}`);
// admin → Settings → Test records (decision 0326): hidden = the Test import records leave the build, so no page, PLP,
// collection, search result, shelf, bag row or wantlist match has them; the listings stay as they are in the admin
const hideTest = testRecordsHidden(textRows);
const products = loaded.products.filter(p => (site.tradeEnabled || p.listing.section !== 'trade') && !(hideTest && p.listing.test));
if (hideTest) console.log(`test records: ${loaded.products.filter(p => p.listing.test).length} hidden`);
console.log(`products: ${products.length} from ${source} · trade ${site.tradeEnabled ? 'on' : 'off'} · wantlist ${site.wantlistEnabled ? 'on' : 'off'}`);
if (source === 'supabase') {
  const env = readEnv();
  liveMeta = `<meta name="hm-supabase-url" content="${escape(env.SUPABASE_URL.replace(/\/$/, ''))}">\n<meta name="hm-supabase-key" content="${escape(env.SUPABASE_PUBLISHABLE_KEY)}">\n`;
}
// shipping config from the same source as the products (null = not set up: the bag says "Calculated at checkout")
const shipping = source === 'supabase' ? await shippingData.fromSupabase(readEnv()) : shippingData.fromJson();
console.log(`shipping: ${shipping && (shipping.rates || []).length ? shipping.rates.length + ' rate(s)' : 'not set up'}`);

// collections (migration 0038, decision 0174): the cards under the home intro and /collections/<slug>/
const collections = await loadCollections({ source });
console.log(`collections: ${collections.length} (${collections.filter(c => c.on_home).length} on the home)`);
// the home's side column (admin → Collections → Genres and tags on the home, decision 0266): [] = automatic
const homeLinks = await loadHomeLinks({ source, texts: textRows });
console.log(`home links: ${homeLinks.length ? homeLinks.length + ' picked' : 'automatic'}`);
// decision 0324: after how many records the mobile home shows the newsletter box (admin → Settings → Newsletter on the
// home), site_texts row `home.newsletter` = { after: n }; no row = after the New in shelf (Home.SHELF_COUNT)
const nlRow = (textRows || []).find(r => r.key === 'home.newsletter');
const nlAfter = nlRow && nlRow.value && Number.isInteger(nlRow.value.after) && nlRow.value.after >= 0 ? nlRow.value.after : null;
console.log(`home newsletter on mobile: after ${nlAfter === null ? 'New in (default)' : nlAfter + ' records'}`);

// the home's Listen (admin → Content → Home, decision 0355): titles from SoundCloud oEmbed at build
site.listen = await loadListen(site.texts, { offline: source === 'json' && process.argv.includes('--offline') });
console.log(`listen: ${site.listen.length ? site.listen.map(l => l.title).join(', ') : 'none'}`);

// only now that the data is here: a failed fetch must not leave an empty dist/
fs.rmSync(path.join(APP, 'dist'), { recursive: true, force: true });
console.log(`dist/${site.outputDir || ''}  (basePath: '${BASE || '/'}')`);

// static assets
write('css/site.css', siteCss);
write('js/site.js', siteJs);
write('js/account.js', accountJs);
write('js/toast.js', toastJs);
write('js/shipping.js', shippingJs);
write('js/pagination.js', paginationJs);
write('js/newsletter.js', newsletterJs);
if (analytics) { write('js/posthog.js', posthogJs); write('js/analytics.js', analyticsJs); }
for (const f of fs.readdirSync(path.join(APP, 'public'))) write('assets/' + f, fs.readFileSync(path.join(APP, 'public', f)));

const order = new Map(products.map((p, i) => [p, i]));
// "More for sale" (PDP, decision 0119): always RELATED_COUNT records when the catalogue has them. First the available
// records of the same section, then the available ones of the other section (none while trade is off), then the
// unavailable ones (sold / reserved, shown with their state); inside each group most shared genres first, then
// listing order. Placeholder logic until the backend provides recommendations.
const RELATED_COUNT = 12;
function relatedTo(product) {
  const genres = new Set(product.release.genres || []);
  const rank = (p) => (p.listing.status === 'available' ? 0 : 2) + (p.listing.section === product.listing.section ? 0 : 1);
  return products
    .filter(p => p !== product)   // trade copies are already out of `products` while trade is off
    .filter(p => product.listing.bargain || !p.listing.bargain)   // a curated record never suggests the Bargain crate (0201)
    .map(p => ({ p, rank: rank(p), score: (p.release.genres || []).filter(g => genres.has(g)).length }))
    .sort((a, b) => a.rank - b.rank || b.score - a.score || order.get(a.p) - order.get(b.p))
    .slice(0, RELATED_COUNT).map(x => x.p);
}
// SEO of a product page (decision 0331). A sold record keeps its page, its title and its place in the sitemap (Gio
// 2026-12-28: people must reach the shop from search engines through sold records too); only the Offer says SoldOut.
// Test import records (decision 0265) are never indexed. Crumbs = the visible breadcrumbs (section / genre) + the record.
const SECTION_PATH = { sale: '/sale/', trade: '/trade/' };
function productSeo(product) {
  const { listing, release } = product;
  const path = `/products/${listing.slug}/`;
  const genre = (release.genres || [])[0];
  const crumbs = [{ name: site.storeName, path: '/' }, { name: Plp.title(listing.section), path: SECTION_PATH[listing.section] }]
    .concat(genre ? [{ name: genre, path: `/genres/${slugText(genre)}/` }] : [], [{ name: productName(release), path }]);
  return { title: SEO.productTitle(product), description: SEO.productDescription(product), image: release.cover || (product.copy.photos || [])[0],
    images: [release.cover].concat(product.copy.photos || []).filter(Boolean),
    type: 'product', robots: listing.test ? 'noindex' : undefined, jsonLd: SEO.productJsonLd(product, { path, crumbs }), lastmod: listing.published_at };
}
for (const product of products) {
  const body = renderToStaticMarkup(React.createElement(Pdp, { product, related: relatedTo(product), site, url }));
  writePage(`products/${product.listing.slug}/index.html`, Object.assign({ template: product.listing.section === 'trade' ? 'pdp_trade' : 'pdp_sale', body }, productSeo(product)));
}

// PLP: the listing of the "For sale" section (Figma: PLP - desktop); "For trade" has no products yet.
// A reserved copy stays in the list with its "Reserved" button: it is paused, not gone (Gio 2026-11-12)
// Sold copies stay too, behind the "Show sold out" filter, ticked by default (Gio 2026-11-12, Figma page `Search`)
// Every PLP: for sale first, sold at the end (Gio 2026-11-24, decision 0174: Plp.soldLast; off for now, decision 0334)
const forSale = Plp.soldLast(products.filter(p => p.listing.section === 'sale' && ['available', 'reserved', 'sold'].includes(p.listing.status)));
writePage('sale/index.html', { template: 'plp', title: 'Reggae and dancehall records for sale', description: 'Reggae and dancehall records for sale from my collection: 7\u201d, 10\u201d, 12\u201d and LPs, graded and with samples and pictures. Fixed price or make an offer.', robots: forSale.length ? undefined : 'noindex', body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'sale', products: forSale, allProducts: products, site, url })) });

// Bargain crate (Gio 2026-11-27, decision 0201; Figma PLP - desktop / bargain crate): the sale records flagged in the
// admin, the third header tab. On the other PLPs they stay hidden until "Show bargain crate" is ticked (pages/plp.js).
const bargain = forSale.filter(p => p.listing.bargain);
writePage('bargain-crate/index.html', { template: 'plp', title: 'Bargain crate: cheap reggae and dancehall records', description: 'Cheap reggae and dancehall records from my collection, often with no sound samples and coming as they are.', robots: bargain.length ? undefined : 'noindex', body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'bargain', products: bargain, allProducts: products, site, url })) });

// For trade (Figma page `Trade`, decision 0068): the trade PLP, one offer page per trade listing, How trading works, About.
// Traded copies stay on the list like sold ones (behind "Show sold out").
const forTrade = Plp.soldLast(products.filter(p => p.listing.section === 'trade' && ['available', 'reserved', 'traded'].includes(p.listing.status)));
if (site.tradeEnabled) writePage('trade/index.html', { template: 'plp', title: 'Reggae and dancehall records for trade', description: 'Reggae and dancehall records not for sale: propose a trade with records from your own collection.', robots: forTrade.length ? undefined : 'noindex', body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'trade', products: forTrade, allProducts: products, site, url })) });
// Catalog (decision 0085, Gio 2026-11-15): every record of both sections mixed, newest first, with the PLP filters.
// Linked only from the home's "See all" under Just in (no tab, no menu item).
const catalog = Plp.soldLast(products.filter(p => forSale.includes(p) || forTrade.includes(p)));
writePage('catalog/index.html', { template: 'plp', title: Plp.title('catalog'), robots: 'noindex',   // = /sale/ + /trade/: a duplicate (0331)
  body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'catalog', products: catalog, allProducts: products, site, url })) });
for (const product of forTrade.filter(p => p.listing.status === 'available')) {
  writePage(`products/${product.listing.slug}/offer/index.html`, { template: 'trade_offer', title: `Propose a trade: ${title(product)}`, body: renderToStaticMarkup(React.createElement(Trade.Offer, { product, site, url })) });
}
// Best offer (Figma page `Offers`, decision 0158): one offer page per available best-offer copy (the same URL as a trade
// offer: a copy is either), the email's confirmation page and the payment page of an accepted offer
const offerCountries = shippingData.countries(shipping);
for (const product of forSale.filter(p => p.listing.price_mode === 'offers' && p.listing.status === 'available')) {
  writePage(`products/${product.listing.slug}/offer/index.html`, { template: 'price_offer', title: `Make an offer: ${title(product)}`, body: renderToStaticMarkup(React.createElement(Offer.PriceOffer, { product, site, url, countries: offerCountries })) });
}
writePage('offer/confirm/index.html', { template: 'offer_confirm', title: 'Confirm your offer', body: renderToStaticMarkup(React.createElement(Offer.OfferConfirm, { site, url })) });
writePage('offer/pay/index.html', { template: 'offer_pay', title: 'Your offer was accepted', body: renderToStaticMarkup(React.createElement(Offer.OfferPay, { site, url })) });
// trade off: no /trade/, no offer pages (forTrade is empty), no How trading works. A Pages deploy replaces the whole
// site, so the pages of the previous build are gone too.
if (site.tradeEnabled) writePage('how-trading-works/index.html', { template: 'trade_info', title: 'How trading works', description: 'How trading works: pick a record, offer some of yours, tell me who you are, and we work out the details together.', body: renderToStaticMarkup(React.createElement(Trade.HowTrading, { site, url })) });
writePage('about/index.html', { template: 'about', title: 'About', description: clip(site.owner && site.owner.bio || `About ${site.storeName}: reggae and dancehall records from my personal collection.`), body: renderToStaticMarkup(React.createElement(Trade.About, { site, url })) });

// Search results (Figma page `Search`, 2026-11-12): /search/?q=… is a PLP of the same copies, matched in the browser
// (scripts/site.js) against each card's data-search text. Static and client-side: fine at hundreds of copies
// (_context/stack.md: a search service only past ~2k).
writePage('search/index.html', { template: 'search', title: 'Search', body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'sale', products: forSale, allProducts: products, site, url, search: true })) });

// Check your wantlist (Figma page `Wantlist`, decision 0152): the visitor connects Discogs, their browser reads the
// wantlist from Discogs and matches it here against each card's data-release / data-master (scripts/site.js →
// initWantlist). Every record of the shop with a page, sold ones too (Gio 2026-11-23), as on /catalog/.
// Also the Discogs OAuth callback (oauth_callback = this page).
if (site.wantlistEnabled) writePage('wantlist/index.html', { template: 'wantlist', title: 'Check your wantlist', body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'catalog', products: catalog, allProducts: products, site, url, wantlist: true })) });

// Bag (decision 0044): one hidden line per listing of the sale section, whatever its status (a copy sold after it was
// added still shows, as unavailable); scripts/site.js shows the visitor's own lines from localStorage
const bagProducts = products.filter(p => p.listing.section === 'sale');   // Best offer copies too: only through an accepted offer (0186)
writePage('bag/index.html', { template: 'bag', title: Bag.title, body: renderToStaticMarkup(React.createElement(Bag.Bag, { products: bagProducts, site, url, shipping, countries: shippingData.countries(shipping) })) });
// after a paid Stripe Checkout (migration 0021, Figma page `Checkout`): site.js takes the paid records out of the bag
writePage('checkout/thanks/index.html', { template: 'checkout_thanks', title: Checkout.title, body: renderToStaticMarkup(React.createElement(Checkout.Thanks, { site, url })) });

// Customer account (decision 0101, Figma page `Account`): sign in with an email code, then the orders bought with that
// email (scripts/account.js reads them from Supabase). Static shells: nothing personal is in the HTML.
writePage('account/index.html', { template: 'account', title: Account.TITLE.orders, body: renderToStaticMarkup(React.createElement(Account.Account, { site, url, view: 'orders' })) });
writePage('account/order/index.html', { template: 'account', title: Account.TITLE.order, body: renderToStaticMarkup(React.createElement(Account.Account, { site, url, view: 'order' })) });
writePage('account/details/index.html', { template: 'account', title: Account.TITLE.details, body: renderToStaticMarkup(React.createElement(Account.Account, { site, url, view: 'details' })) });

// Legal pages (decision 0079, Figma page `Legal`): content/legal/<page>.md → /<page>/. What Gio still has to fill
// (site.json → legal, [[TO FILL]] in the text) is listed here, so a build never hides a placeholder.
const LEGAL_DESCRIPTION = {
  grading: 'How the records are graded: on a scale from M to F, with samples recorded from the copy you buy.',
  shipping: 'Where records ship, what it costs and when they leave: packed for vinyl, with tracking.',
  terms: `The terms of a purchase at ${site.storeName}: private sales of second-hand records.`,
  privacy: `What ${site.storeName} keeps about you and why: as little as possible.`
};
for (const p of Legal.PAGES) {
  const md = Content.markdownFromSections(site.pageTitles[p], site.texts[`page.${p}`].sections);
  const { title: t, body, missing } = Legal.legalPage(p, { site, url, shipping, countries: shippingData.countries(shipping), md });
  writePage(`${p}/index.html`, { template: 'legal', title: t, description: LEGAL_DESCRIPTION[p], body: renderToStaticMarkup(body) });
  if (missing.length) console.log(`    to fill: ${missing.join(' · ')}`);
}
// Contact (decision 0093): email + form, in place of an Impressum (Gio sells privately)
writePage('contact/index.html', { template: 'contact', title: 'Contact', description: `Questions about a record, an order${site.tradeEnabled ? ' or a trade' : ''}? Write to me.`, body: renderToStaticMarkup(React.createElement(ContactPage.Contact, { site, url })) });
// the link in the newsletter confirmation email lands here (decision 0103)
writePage('newsletter/confirm/index.html', { template: 'newsletter_confirm', title: Newsletter.title, body: renderToStaticMarkup(React.createElement(Newsletter.ShopConfirm, { site, url })) });

// Collections (Figma page `Collections` + PLP - desktop / collection, decision 0174): one PLP per collection with the
// sale records that match its rules (packages/collections), sold at the end like every PLP. A collection with no
// record still gets its page (zero results) and its card (Gio 2026-11-24). Sale only, as the home.
const collectionPages = collections.map(c => ({ c, products: forSale.filter(p => CollectionRules.matches(c, {
  id: p.release.id, year: p.release.year, year_precision: p.release.year_precision, genres: p.release.genres_full || p.release.genres_all || p.release.genres, tags: p.release.tags_full || p.release.tags })) }));
for (const { c, products: inIt } of collectionPages) {
  writePage(`collections/${c.slug}/index.html`, { template: 'collection', title: c.name, robots: inIt.length ? undefined : 'noindex',
    description: `${c.name}: ${inIt.length} reggae and dancehall record${inIt.length === 1 ? '' : 's'} from my collection, graded and with samples and pictures.`, body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'sale', products: inIt, allProducts: products, site, url, collection: c })) });
}
// Artist, label and genre pages (decision 0331): one static PLP per entity with every record of the shop that has it,
// sold ones included (sold last), so each artist, label and genre has a URL a search engine can rank. Values as the PLP
// filters (pages/plp.js): artist / label = entity slugs (a label page holds its whole family, 0238), genre = genres_all
// (a genre holds the genres inside it, 0282). Indexable from ENTITY_MIN_RECORDS records not from the Test import;
// fewer = the page exists for the links but is noindex and out of the sitemap. No record = no page.
const entityPool = Plp.soldLast(products);
const entityCounts = { artist: 0, label: 0, genre: 0, indexed: 0 };
for (const [kind, facet] of [['artist', Plp.HIDDEN_FACETS[0]], ['label', Plp.HIDDEN_FACETS[1]], ['genre', Plp.FACETS[0]]]) {
  const names = new Map();   // slug → name
  const records = new Map();   // slug → products
  for (const p of entityPool) {
    const pairs = kind === 'genre' ? facet.values(p).map(n => [slugText(n), n]) : facet.refs(p).map(r => [r.slug, r.name]);
    for (const [slug, name] of pairs) {
      if (!slug) continue;
      if (!names.has(slug)) names.set(slug, name);
      if (!records.has(slug)) records.set(slug, []);
      if (!records.get(slug).includes(p)) records.get(slug).push(p);
    }
  }
  const E = SEO.ENTITY[kind];
  for (const [slug, inIt] of records) {
    const name = names.get(slug);
    const real = inIt.filter(p => !p.listing.test).length;
    const indexed = real >= ENTITY_MIN_RECORDS;
    entityCounts[kind]++; if (indexed) entityCounts.indexed++;
    const path = `/${E.dir}/${slug}/`;
    writePage(`${E.dir}/${slug}/index.html`, { template: `entity_${kind}`, title: E.title(name), robots: indexed ? undefined : 'noindex',
      description: SEO.entityDescription(kind, name, inIt),
      image: (inIt.find(p => p.release.cover) || { release: {} }).release.cover,
      jsonLd: [SEO.breadcrumbJsonLd([{ name: site.storeName, path: '/' }, { name, path }])],
      lastmod: inIt.map(p => p.listing.published_at).filter(Boolean).sort().pop(),
      body: renderToStaticMarkup(React.createElement(Plp.Plp, { section: 'catalog', products: inIt, allProducts: products, site, url,
        collection: { name, kind, heading: E.title(name) } })) });
  }
}
console.log(`entity pages: ${entityCounts.artist} artists, ${entityCounts.label} labels, ${entityCounts.genre} genres (${entityCounts.indexed} indexable from ${ENTITY_MIN_RECORDS} records)`);
const homeCollections = collections.filter(c => c.on_home).map(c => ({ label: c.name, href: url(`/collections/${c.slug}/`) }));

// Home (Figma page `Home`, decision 0120): intro, genres, New in, newsletter, Recent. Its newsletter box replaces the
// footer's signup there (Figma Home v2: footer `newsletter` off)
writePage('index.html', { template: 'home', title: Home.title, description: `Reggae and dancehall records from my personal collection: 7\u201d, 10\u201d, 12\u201d and LPs, graded and with samples and pictures. Fixed prices, offers${site.tradeEnabled ? ' and trades' : ''}.`,
  jsonLd: SEO.homeJsonLd({ sameAs: site.identityEnabled ? (site.owner.links || []).map(l => l.href).filter(h => /^https:\/\/(www\.)?(instagram|discogs)\.com\/./.test(h)) : [] }), body: renderToStaticMarkup(React.createElement(Home.Home, { products, site, url, collections: homeCollections, homeLinks, newsletterAfter: nlAfter })), footerNewsletter: false });
// Cloudflare Pages response headers (target pages only). Until launch the shop lives on staging.highmuzik.com
// (behind Cloudflare Access) and store-front-6fx.pages.dev: neither may be indexed (site.json → noindex).
// Since decision 0331: the hosts in site.json → noindexHosts (pages.dev, staging) stay noindex after launch too.
if (targetArg === 'pages') write('_headers', SEO.headers());
// 404 (decision 0331): Cloudflare Pages answers an unknown URL with /404.html and status 404. Without it Pages serves
// the home with 200 for every wrong or removed URL (single-page mode): soft 404s for search engines.
writePage('404.html', { path: null, template: 'not_found', title: NotFound.title, body: renderToStaticMarkup(React.createElement(NotFound.NotFound, { site, url })) });
// robots.txt + sitemap.xml (decision 0331): while the shop is hidden (site.noindex) robots.txt disallows everything
// and there is no sitemap; live, the sitemap lists every indexable page (sold records too, Gio 2026-12-28).
write('robots.txt', SEO.robotsTxt());
if (!site.noindex && site.siteUrl) write('sitemap.xml', SEO.sitemap(sitemapEntries));
console.log(`seo: ${site.noindex ? 'hidden (noindex, no sitemap)' : `live, sitemap of ${sitemapEntries.length} pages`}${site.siteUrl ? '' : ' · no siteUrl: no canonical'}`);
if (site.testShop) finishTestShop();
console.log(`done: ${products.length} product page(s), ${forSale.length} for sale (${bargain.length} in the bargain crate)` + (site.tradeEnabled ? `, ${forTrade.length} for trade` : ', trade off'));
}
// ── test shop (_context/test-shop.md) ──────────────────────────────────────
// site.json names the staging project in its endpoints (newsletter, contact, offer, trade…): the test target swaps
// that origin for the build's own SUPABASE_URL, so a friend's offer or contact message reaches the test project only
function pointAtTestProject() {
  const staging = site.testShop.stagingSupabaseUrl.replace(/\/$/, '');
  const own = (readEnv().SUPABASE_URL || '').replace(/\/$/, '');
  if (!own) throw new Error('test shop: SUPABASE_URL (the store-test project) is not set');
  if (own === staging) throw new Error('test shop: SUPABASE_URL is the staging project');
  if (sourceArg !== 'supabase') throw new Error('test shop: build with --source=supabase');
  const swap = (v) => typeof v === 'string' ? v.split(staging).join(own)
    : Array.isArray(v) ? v.map(swap)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v;
  for (const k of Object.keys(site)) if (k !== 'targets' && k !== 'testShop') site[k] = swap(site[k]);
}
// the password (Cloudflare Pages advanced mode: dist/_worker.js answers every request) and a last check that no
// page or script still names the staging project
function finishTestShop() {
  write('_worker.js', fs.readFileSync(path.join(APP, 'test-shop/worker.js')));
  const ref = new URL(site.testShop.stagingSupabaseUrl).hostname.split('.')[0];
  const leaks = [];
  (function scan(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) scan(f);
      else if (/\.(html|js|css|json|txt|xml)$/.test(e.name) && fs.readFileSync(f, 'utf8').includes(ref)) leaks.push(path.relative(DIST, f));
    }
  })(DIST);
  if (leaks.length) throw new Error(`test shop: the staging project is still named in ${leaks.slice(0, 5).join(', ')}${leaks.length > 5 ? '…' : ''}`);
  console.log('test shop: password worker written, no trace of staging');
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
