/* apps/storefront/pages/seo.js — what search engines and link previews read (decision 0331).
   One place for: meta description, canonical, robots, Open Graph / Twitter, JSON-LD (Product, BreadcrumbList,
   Organization, WebSite), the sitemap, robots.txt and the _headers rules.
   Everything absolute is built from site.json → siteUrl (set on the Pages target only): no siteUrl = no canonical,
   no og:url, no sitemap. site.noindex (true until launch) = every page says noindex and no sitemap is written:
   the shop stays hidden while it is on staging (Gio 2026-12-28). */
'use strict';
const { productName, labelRef, artistRefs, formatPrice, isOffers, isUnpriced, grading } = require('./shell.js');

// pages that never belong in a search result: personal, transactional, duplicate or temporary (by analytics template)
const NOINDEX_TEMPLATES = new Set(['search', 'bag', 'checkout_thanks', 'account', 'trade_offer', 'price_offer',
  'offer_confirm', 'offer_pay', 'newsletter_confirm', 'wantlist', 'shelves_preview', 'not_found']);
// an artist, label or genre page is indexable from this many records, sold ones included (decision 0331). Below it the
// page exists (the links on the PDP work) but is noindex,follow and out of the sitemap: with one copy per record, a
// one-record page would almost duplicate the product page. It turns indexable by itself when a second record arrives.
const ENTITY_MIN_RECORDS = 2;

const clip = (s, n = 160) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026'; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// JSON inside <script>: no "</" can close the tag early
const jsonScript = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function create(site) {
  const root = (site.siteUrl || '').replace(/\/$/, '');
  // an absolute URL for a site path ('/sale/') or a media URL that is already absolute
  const abs = (p) => (!p ? null : /^https?:\/\//.test(p) ? p : root ? root + p : null);
  // the link preview of a page with no record photo: the live favicon (illustration on white, 0127) until a share
  // image is designed in Figma (design/open.md)
  const DEFAULT_IMAGE = '/assets/apple-touch-icon-live.png';

  // the <head> tags of one page
  function head({ title, description, path, template, robots, image, type = 'website', jsonLd = [] }) {
    const noindex = site.noindex || robots === 'noindex' || NOINDEX_TEMPLATES.has(template);
    const canonical = !noindex && path ? abs(path) : null;
    const img = abs(image || DEFAULT_IMAGE);
    return [
      description ? `<meta name="description" content="${esc(clip(description))}">` : '',
      noindex ? '<meta name="robots" content="noindex,follow">' : '',
      canonical ? `<link rel="canonical" href="${esc(canonical)}">` : '',
      `<meta property="og:site_name" content="${esc(site.storeName)}">`,
      `<meta property="og:type" content="${type}">`,
      `<meta property="og:title" content="${esc(title)}">`,
      description ? `<meta property="og:description" content="${esc(clip(description, 200))}">` : '',
      canonical ? `<meta property="og:url" content="${esc(canonical)}">` : '',
      img ? `<meta property="og:image" content="${esc(img)}">` : '',
      `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
      ...jsonLd.filter(Boolean).map(jsonScript)
    ].filter(Boolean).join('\n') + '\n';
  }
  const indexable = ({ template, robots }) => !site.noindex && robots !== 'noindex' && !NOINDEX_TEMPLATES.has(template);

  // ── product pages ──
  // "7\" vinyl", "LP vinyl", but "Tape"
  const medium = (r) => (!r.format ? 'vinyl' : /tape|cd/i.test(r.format) ? r.format : `${r.format} vinyl`);
  // the <title>: what people type, the record + its format, label and year ("Little Meeky - Swear (7" vinyl, Kesta, 1985)")
  const productTitle = (p) => {
    const r = p.release;
    return `${productName(r)} (${[medium(r), r.label, r.year].filter(Boolean).join(', ')})`;
  };
  const statusText = (l) => (['sold', 'traded'].includes(l.status) ? 'Sold out'
    : l.section === 'trade' ? 'For trade' : isOffers(l) ? 'Make an offer' : isUnpriced(l) ? null : formatPrice(l.price));
  function productDescription(p) {
    const { release: r, copy: c, listing: l, samples = [] } = p;
    const facts = [`${productName(r)}, ${medium(r)}${r.label ? ` on ${r.label}` : ''}${r.cat_no ? ` (${r.cat_no})` : ''}${r.year ? `, ${r.year}` : ''}.`,
      grading(c) ? `${grading(c)}.` : '', statusText(l) ? `${statusText(l)}.` : '', samples.length ? 'Listen to the samples.' : ''];
    const notes = (c.notes || '').trim();
    const note = notes ? clip(notes, 70).replace(/([^.!?\u2026])$/, '$1.') : '';
    return [facts[0], note, ...facts.slice(1)].filter(Boolean).join(' ');
  }
  const AVAILABILITY = { available: 'InStock', reserved: 'InStock', sold: 'SoldOut', traded: 'SoldOut' };
  function productJsonLd(p, { path, crumbs }) {
    const { release: r, copy: c, listing: l } = p;
    const images = [r.cover].concat(c.photos || []).filter(Boolean).map(abs).filter(Boolean);
    const priced = l.section === 'sale' && !isOffers(l) && !isUnpriced(l) && l.price;
    const product = {
      '@context': 'https://schema.org', '@type': 'Product',
      name: productName(r),
      description: productDescription(p),
      image: images.length ? images : undefined,
      sku: l.sku ? String(l.sku) : l.id,
      brand: r.label ? { '@type': 'Brand', name: r.label } : undefined,
      category: 'Media > Music & Sound Recordings > Vinyl',
      url: abs(path) || undefined,
      // what a record collector searches beside the title: artists, label, catalogue number, year, genres
      additionalProperty: [
        ...artistRefs(r).map((a) => ({ '@type': 'PropertyValue', name: 'Artist', value: a.name })),
        r.cat_no ? { '@type': 'PropertyValue', name: 'Catalogue number', value: r.cat_no } : null,
        r.year ? { '@type': 'PropertyValue', name: 'Year', value: String(r.year) } : null,
        r.country ? { '@type': 'PropertyValue', name: 'Country', value: r.country } : null,
        c.condition_media ? { '@type': 'PropertyValue', name: 'Media condition', value: [c.condition_media, c.condition_media_b].filter(Boolean).join(' / ') } : null,
        c.condition_sleeve && c.sleeve_type !== 'none' ? { '@type': 'PropertyValue', name: 'Sleeve condition', value: c.condition_sleeve } : null,
        ...(r.genres || []).map((g) => ({ '@type': 'PropertyValue', name: 'Genre', value: g }))
      ].filter(Boolean),
      // one copy, second hand: an Offer only when there is a price (no price = offers, trade or unpriced)
      offers: priced ? {
        '@type': 'Offer',
        url: abs(path) || undefined,
        price: (l.price.amount / 100).toFixed(2),
        priceCurrency: l.price.currency || 'EUR',
        availability: `https://schema.org/${AVAILABILITY[l.status] || 'OutOfStock'}`,
        itemCondition: 'https://schema.org/UsedCondition',
        seller: { '@type': 'Organization', name: site.storeName }
      } : undefined
    };
    return [product, breadcrumbJsonLd(crumbs)];
  }
  // crumbs = [{ name, path }], the page itself last
  const breadcrumbJsonLd = (crumbs) => (crumbs && crumbs.length && root ? {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) }))
  } : null);

  // ── home ──
  function homeJsonLd({ sameAs = [] } = {}) {
    if (!root) return [];
    return [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: site.storeName, url: root + '/' },
      { '@context': 'https://schema.org', '@type': 'OnlineStore', name: site.storeName, url: root + '/',
        logo: abs('/assets/logo.png'), sameAs: sameAs.length ? sameAs : undefined }
    ];
  }

  // ── artist / label / genre pages ──
  const ENTITY = {
    artist: { dir: 'artists', title: (n) => `${n} vinyl records`, text: (n, k) => `${k} by ${n} on vinyl` },
    label: { dir: 'labels', title: (n) => `${n} records on vinyl`, text: (n, k) => `${k} on the ${n} label` },
    genre: { dir: 'genres', title: (n) => `${n} vinyl records`, text: (n, k) => k.replace(/ record/, ` ${n} record`) + ' on vinyl' }
  };
  function entityDescription(kind, name, products) {
    const n = products.length;
    const formats = [...new Set(products.map((p) => p.release.format).filter(Boolean))].join(', ');
    const years = products.map((p) => p.release.year).filter(Boolean).sort();
    const span = years.length ? (years[0] === years[years.length - 1] ? ` from ${years[0]}` : ` from ${years[0]} to ${years[years.length - 1]}`) : '';
    return `${ENTITY[kind].text(name, `${n} record${n === 1 ? '' : 's'}`)}${formats ? ` (${formats})` : ''}${span}, graded and with samples to listen to.`;
  }

  // ── sitemap, robots.txt, _headers ──
  function sitemap(entries) {
    // images: the record photos of a product page, so covers and labels can be found in image search
    const urls = entries.map((e) => `  <url><loc>${esc(abs(e.path))}</loc>${e.lastmod ? `<lastmod>${String(e.lastmod).slice(0, 10)}</lastmod>` : ''}`
      + (e.images || []).map(abs).filter(Boolean).map((i) => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join('') + '</url>');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  }
  // hidden: nobody crawls anything. Live: everything may be crawled; the pages that must stay out of results say
  // noindex themselves (a page blocked here could never be read, so its noindex would never be seen)
  const robotsTxt = () => (site.noindex || !root
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${root}/sitemap.xml\n`);
  // Cloudflare Pages: the same deployment answers on every host. Only the live host may be indexed: the others
  // (site.json → noindexHosts: pages.dev, staging) always answer noindex, and every host while the shop is hidden.
  const headers = () => (site.noindex ? ['/*', '  X-Robots-Tag: noindex']
    : (site.noindexHosts || []).flatMap((host) => [`https://${host}/*`, '  X-Robots-Tag: noindex'])).join('\n') + '\n';

  return { head, indexable, productTitle, productDescription, productJsonLd, breadcrumbJsonLd, homeJsonLd, ENTITY, entityDescription, sitemap, robotsTxt, headers, abs };
}

module.exports = { create, NOINDEX_TEMPLATES, ENTITY_MIN_RECORDS, clip };
