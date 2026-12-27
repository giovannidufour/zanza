/* apps/storefront/data/products.js — where the build gets its products from.
   Returns products in the storefront contract ({ listing, release, copy, samples }, see content/products/*.json),
   in listing order. Two sources:
   - Supabase (default when apps/storefront/.supabase.env exists): public REST API, publishable key, drafts and archived copies excluded by RLS
   - local JSON (content/products/*.json): fallback, or forced with `--source=json`
   Media columns in the DB hold storage keys; mediaUrl() turns them into URLs with site.json → mediaBaseUrl.
   Absolute URLs (imported test content) and root-relative paths ('/assets/…') pass through. */
'use strict';
const fs = require('fs');
const path = require('path');
const Images = require('../../../packages/images/images.js');
const Collections = require('../../../packages/collections/collections.js');
const Pagination = require('../../../packages/pagination/pagination.js');

const APP = path.resolve(__dirname, '..');
const ENV_FILE = path.join(APP, '.supabase.env');   // git-ignored: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY

function readEnv() {
  const env = Object.assign({}, process.env);
  if (fs.existsSync(ENV_FILE)) {
    for (const line of fs.readFileSync(ENV_FILE, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2];
    }
  }
  return env;
}

function mediaUrlFor(site) {
  const base = (site.mediaBaseUrl || '').replace(/\/$/, '');
  return (key) => {
    if (!key) return null;
    if (/^https?:\/\//.test(key) || key.startsWith('/')) return key;
    if (!base) throw new Error(`media key "${key}" needs site.json → mediaBaseUrl`);
    return `${base}/${key}`;
  };
}

// local JSON: listing order = listing id order (as before the database)
function fromJson() {
  const dir = path.join(APP, 'content/products');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .sort((a, b) => a.listing.id.localeCompare(b.listing.id));
}

// displayed name (Figma "Create listing"): custom title if set; otherwise "Artist - Title 1 / Title 2",
// or "Artist 1 - Title 1 / Artist 2 - Title 2" when a later line has its own artist (empty artist = same as line 1)
function nameOf(lines, customTitle) {
  if (customTitle) return customTitle;
  const own = lines.slice(1).some((l) => l.artist && l.artist !== lines[0].artist);
  if (!own) return `${lines[0].artist} - ${lines.map((l) => l.title).join(' / ')}`;
  return lines.map((l) => `${l.artist || lines[0].artist} - ${l.title}`).join(' / ');
}

// a checkout hold that has expired counts as available (same rule as public.effective_status, migration 0004)
function effectiveStatus(row) {
  return row.status === 'reserved' && row.reserved_until && new Date(row.reserved_until) <= new Date() ? 'available' : row.status;
}

// one DB row (listing + embedded release, its lines and samples) → the storefront contract.
// Featured image = first photo: it is the release `cover`, the rest are the copy photos (none when there is one photo).
// custom title links (migration 0031, decision 0147): [{ start, end, artist_id, name }] → [{ start, end, ref: { slug, name } }].
// The artist by id, else by name; one that cannot be found stays text. null (a title saved before 0147) stays null.
function titleLinksOf(row, artists) {
  if (!Array.isArray(row.custom_title_links)) return null;
  const byName = (n) => artists.find((a) => a.name.toLowerCase() === String(n || '').toLowerCase());
  return row.custom_title_links.map((l) => {
    const a = (l.artist_id && artists.find((x) => x.id === l.artist_id)) || byName(l.name);
    return { start: l.start, end: l.end, ref: a ? { slug: a.slug, name: a.name } : null };
  });
}

function toProduct(row, mediaUrl, artists = [], families = {}, genreRows = [], hiddenTags = new Set()) {
  const r = row.release;
  const lines = (r.lines || []).slice().sort((a, b) => a.position - b.position);
  const photos = row.photo_keys.map(mediaUrl);
  // hidden in the shop (decision 0297): a hidden genre / tag is left out of everything the shop prints or filters by;
  // `genres_full` / `tags_full` keep every name, for the collections only
  const hiddenGenres = new Set(genreRows.filter((g) => g.hidden).map((g) => g.name));
  const shownG = (names) => names.filter((n) => !hiddenGenres.has(n));
  const genresFull = Collections.withParents(r.genres || [], genreRows);
  const tagsFull = (r.tag_rows || []).slice().sort((a, b) => a.position - b.position).map((t) => t.tag.name);
  return {
    listing: {
      id: row.id,
      slug: row.slug,
      section: row.section,
      status: effectiveStatus(row),
      price: row.price_cents == null ? null : { amount: row.price_cents, currency: row.currency },
      // 'offers' = no price, buyers make offers (migration 0034, decision 0158); a database before 0034: 'fixed'
      price_mode: row.price_mode || 'fixed',
      sku: row.sku,
      // a record of an admin Test import batch (decision 0265): admin → Settings can hide them all (decision 0326)
      test: !!(row.import_source && row.import_source.tool === 'test-import'),
      weight_g: row.weight_g || null,   // shipping: own weight; null = the format's (decision 0057)
      custom_title: row.custom_title,
      custom_title_links: titleLinksOf(row, artists),
      published_at: row.published_at || null,   // the dashboard; the home follows sort_order (decision 0232)
      bargain: !!row.bargain   // Bargain crate (migration 0046, decision 0201): /bargain-crate/, hidden elsewhere until ticked
    },
    release: {
      id: r.id,   // the release itself: what admin → Play places on a shelf (pages/shelves.js)
      discogs_release_id: r.discogs_release_id,
      discogs_master_id: r.discogs_master_id,
      name: nameOf(lines, row.custom_title),
      artist: lines[0].artist,
      title: lines.map((l) => l.title).join(' / '),
      // artists: the entities behind the printed credit (migration 0006), so a filter by artist also finds the
      // records where the credit is spelled differently (an alias)
      lines: lines.map((l) => ({
        side: String.fromCharCode(64 + l.position), artist: l.artist, title: l.title,
        artists: (l.line_artists || []).slice().sort((a, b) => a.position - b.position)
          .filter((a) => a.artist).map((a) => ({ slug: a.artist.slug, name: a.artist.name, join: a.join_text }))
      })),
      label: r.label,
      label_ref: r.label_entity ? { slug: r.label_entity.slug, name: r.label_entity.name,   // the label entity
        family: families[r.label_entity.slug] || [] } : null,   // its parent and sublabels (decision 0238)
      pre_release: !!r.pre_release,
      cat_no: r.cat_no,
      year: r.year,
      year_precision: r.year_precision || 'year',   // 'decade' = year is the first year of a decade, "1990s" (0082)
      country: r.country,
      format: r.format,
      macro_genre: r.macro_genre,   // Discogs genre (Reggae), not shown as a filter (0048)
      genres: r.genres && shownG(r.genres),   // genres (Discogs styles), in order
      // + the genres that contain them (decision 0282): what filters, collections and the search match; not printed
      genres_all: shownG(genresFull),
      genres_full: genresFull,
      // name → name of the genre it is inside, for the genres above: the PLP filter nests them (decision 0296)
      genre_parents: genreParentNames(shownG(genresFull), genreRows, hiddenGenres),
      tags: tagsFull.filter((n) => !hiddenTags.has(n)),   // the shop's own tags
      tags_full: tagsFull,
      tracklist: r.tracklist,
      // Discogs credits (decision 0148): every role, in Discogs order; not shown, the search uses the producers
      // (pages/plp.js searchTextOf). aliases = the person's other spellings ("C.S. Dodd", "Coxsone").
      credits: (r.credits || []).slice().sort((a, b) => a.position - b.position).filter((c) => c.artist).map((c) => ({
        role: c.role, credit: c.credit || null, tracks: c.tracks || null,
        artist: { slug: c.artist.slug, name: c.artist.name, aliases: (c.artist.aliases || []).map((a) => a.name) }
      })),
      cover: photos[0] || null
    },
    copy: {
      condition_media: row.condition_media,
      condition_media_b: row.condition_media_b,   // side B, null = not graded (migration 0013)
      sleeve_type: row.sleeve_type,
      condition_sleeve: row.condition_sleeve,
      condition_notes: row.condition_notes,
      notes: row.notes,
      photos: photos.slice(1)
    },
    samples: (r.samples || []).slice().sort((a, b) => a.sort - b.sort).map((s) => ({
      track_position: s.track_position,
      // the admin form does not ask a title per sample: a sample on a line plays that line's track
      title: s.title || ((lines.find((l) => l.id === s.line_id) || {}).title) || null,
      audio_url: mediaUrl(s.audio_key),
      duration: s.duration_s,
      source: s.source
    }))
  };
}

// listing order: newest published first; imported test content keeps its old order (legacy id)
// Gio's order from the admin (listings.sort_order, migration 0029, decision 0129; lower = first). Without it (a database
// before 0029, or the JSON in content/): newest published first, as before.
function byListingOrder(a, b) {
  const sa = a.sort_order, sb = b.sort_order;
  if (sa !== undefined && sa !== null && sb !== undefined && sb !== null && Number(sa) !== Number(sb)) return Number(sa) - Number(sb);
  return String(b.published_at || '').localeCompare(String(a.published_at || '')) ||
    String((a.import_source || {}).legacy_id || '').localeCompare(String((b.import_source || {}).legacy_id || '')) ||
    a.slug.localeCompare(b.slug);
}

async function fromSupabase(env, site, fetchImpl = fetch) {
  const selectOf = (credits) => '*,release:releases(*,label_entity:labels(slug,name),' +
    'lines:release_lines(*,line_artists:release_line_artists(position,join_text,artist:artists(slug,name))),' +
    (credits ? 'credits:release_credits(position,role,credit,tracks,artist:artists(slug,name,aliases:artist_aliases(name))),' : '') +
    'samples(*),tag_rows:release_tags(position,tag:tags(name)))';
  const get = (select) => fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/listings?select=${encodeURIComponent(select)}`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  let res = await get(selectOf(true));
  // a database before migration 0032 has no release_credits (PostgREST answers 400): build without credits, as before
  if (res.status === 400) res = await get(selectOf(false));
  if (!res.ok) throw new Error(`Supabase: ${res.status} ${await res.text()}`);
  const rows = await res.json();
  const mediaUrl = mediaUrlFor(site);
  // the artists a custom title links to by hand (0147) may not be credited on the release: read them once
  let artists = [];
  if (rows.some((r) => Array.isArray(r.custom_title_links) && r.custom_title_links.length)) {
    const ar = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/artists?select=id,slug,name`, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
    });
    if (!ar.ok) throw new Error(`Supabase artists: ${ar.status} ${await ar.text()}`);
    artists = await ar.json();
  }
  const families = await labelFamilies(env, fetchImpl);
  const genreRows = await genreParents(env, fetchImpl);
  const hiddenTags = await hiddenTagNames(env, fetchImpl);
  return rows.sort(byListingOrder).map((row) => toProduct(row, mediaUrl, artists, families, genreRows, hiddenTags));
}

function genreParentNames(names, genreRows, hidden = new Set()) {
  const byId = new Map(genreRows.map((g) => [g.id, g])), byName = new Map(genreRows.map((g) => [g.name, g])), out = {};
  for (const n of names) {
    let par = byName.get(n), steps = 0;
    do { par = par && par.parent_id && byId.get(par.parent_id); } while (par && hidden.has(par.name) && ++steps < 20);   // a hidden parent is stepped over
    if (par && !hidden.has(par.name)) out[n] = par.name;
  }
  return out;
}

// genre families (migration 0056, decision 0282): [{ id, name, parent_id }]. A database before 0056 has no parent_id
// (PostgREST answers 400): no families, every genre stands alone.
async function genreParents(env, fetchImpl = fetch) {
  const get = (cols) => fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/genres?select=${cols}`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  let res = await get('id,name,parent_id,hidden');
  if (res.status === 400) res = await get('id,name,parent_id');   // before migration 0062: nothing is hidden
  if (res.status === 400) return [];
  if (!res.ok) throw new Error(`Supabase genres: ${res.status} ${await res.text()}`);
  return res.json();
}

// the tags hidden in the shop (migration 0062, decision 0297); a database before it has none
async function hiddenTagNames(env, fetchImpl = fetch) {
  const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/tags?select=name&hidden=is.true`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  if (res.status === 400) return new Set();
  if (!res.ok) throw new Error(`Supabase tags: ${res.status} ${await res.text()}`);
  return new Set((await res.json()).map((t) => t.name));
}

// label families (migration 0053, decision 0238): slug → the other labels of its family [{ slug, name }], i.e. every
// label under the same top label (the top one included). The PLP's ?label= then matches the whole family. A database
// before 0053 has no parent_id (PostgREST answers 400): no families.
async function labelFamilies(env, fetchImpl = fetch) {
  const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/labels?select=id,slug,name,parent_id`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  if (res.status === 400) return {};
  if (!res.ok) throw new Error(`Supabase labels: ${res.status} ${await res.text()}`);
  return familiesOf(await res.json());
}
function familiesOf(labels) {
  const byId = new Map(labels.map((b) => [b.id, b]));
  const rootOf = (b) => {
    const seen = new Set();
    while (b.parent_id && byId.has(b.parent_id) && !seen.has(b.id)) { seen.add(b.id); b = byId.get(b.parent_id); }
    return b.id;
  };
  const groups = new Map();
  for (const b of labels) {
    const root = rootOf(b);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(b);
  }
  const out = {};
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const b of group) out[b.slug] = group.filter((x) => x !== b).map((x) => ({ slug: x.slug, name: x.name }));
  }
  return out;
}

// shop-wide switches (migration 0023, decision 0102; migration 0025, decision 0106): shop_settings in the database is
// the single source of truth. tradeEnabled = false → the build leaves out every trade page, link, record and mention
// (trade_enabled is the effective value: off too while identity is off). identityEnabled = false → the Store profile and
// no trace of Gio. Local JSON: both on, unless `--trade=off` / `--identity=off`. A database without the table or the
// column yet (migration not applied) = on, as before. select=* so a missing column is not an error.
async function settingsFromSupabase(env, fetchImpl = fetch) {
  const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/shop_settings?select=*`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  if (res.status === 404) return { tradeEnabled: true, identityEnabled: true, wantlistEnabled: true, perPage: Pagination.DEFAULT_PER_PAGE };   // PGRST205: no shop_settings table yet
  if (!res.ok) throw new Error(`Supabase shop_settings: ${res.status} ${await res.text()}`);
  const row = (await res.json())[0];
  return { tradeEnabled: !row || row.trade_enabled !== false, identityEnabled: !row || row.identity_enabled !== false,
    wantlistEnabled: !row || row.wantlist_enabled !== false,   // Check your wantlist (migration 0033, decision 0152)
    // Records per page of the PLPs (migration 0039, decision 0179); no column yet = the default (20)
    perPage: row && row.records_per_page > 0 ? row.records_per_page : Pagination.DEFAULT_PER_PAGE };
}

// the texts Gio saved in the admin (page Content, migration 0025, decision 0106): [{ key, value, updated_at }].
// No table yet = none: the shop uses the texts in the repo (packages/content/content.js defaults).
async function textsFromSupabase(env, fetchImpl = fetch) {
  const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/site_texts?select=key,value,updated_at`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Supabase site_texts: ${res.status} ${await res.text()}`);
  return res.json();
}

// collections (migration 0038, decision 0174): [{ id, name, slug, years, genres, tags, on_home, sort_order }] in Gio's
// order, genre and tag ids resolved to names (packages/collections → resolve). No table yet = none (no row on the home).
// Local JSON: content/collections.json (examples, already with names).
async function collectionsFromSupabase(env, fetchImpl = fetch) {
  const base = env.SUPABASE_URL.replace(/\/$/, '');
  const get = (q) => fetchImpl(`${base}/rest/v1/${q}`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' } });
  const res = await get('collections?select=*&order=sort_order.asc,created_at.asc');
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Supabase collections: ${res.status} ${await res.text()}`);
  const rows = await res.json();
  if (!rows.length) return [];
  const [g, t] = await Promise.all([get('genres?select=id,name'), get('tags?select=id,name')]);
  if (!g.ok || !t.ok) throw new Error(`Supabase genres/tags: ${g.status} ${t.status}`);
  const genres = await g.json(), tags = await t.json();
  return rows.map((r) => Collections.resolve(r, genres, tags));
}

// the genres and tags Gio picked for the home's side column (admin → Collections, decision 0266): the site_texts row
// `home.links` = { items: [{ kind: 'genre' | 'tag', id }] } (no migration: site_texts takes any key, admin_set_text
// rebuilds the shop). Ids resolved to names here, so a renamed genre follows; a deleted one drops out.
// [] = nothing picked (or no row): the home stays automatic. Local JSON: [] too.
async function homeLinksFromSupabase(env, rows, fetchImpl = fetch) {
  const row = (rows || []).find((r) => r.key === HOME_LINKS_KEY);
  const items = (row && row.value && Array.isArray(row.value.items) ? row.value.items : []).filter((x) => x && (x.kind === 'genre' || x.kind === 'tag') && x.id);
  if (!items.length) return [];
  const base = env.SUPABASE_URL.replace(/\/$/, '');
  const get = (q) => fetchImpl(`${base}/rest/v1/${q}`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' } });
  const [g, t] = await Promise.all([get('genres?select=id,name'), get('tags?select=id,name')]);
  if (!g.ok || !t.ok) throw new Error(`Supabase genres/tags: ${g.status} ${t.status}`);
  const names = { genre: new Map((await g.json()).map((r) => [r.id, r.name])), tag: new Map((await t.json()).map((r) => [r.id, r.name])) };
  return items.map((x) => ({ kind: x.kind, name: names[x.kind].get(x.id) })).filter((x) => x.name);
}
const HOME_LINKS_KEY = 'home.links';

function collectionsFromJson() {
  const f = path.join(APP, 'content/collections.json');
  if (!fs.existsSync(f)) return [];
  return JSON.parse(fs.readFileSync(f, 'utf8')).sort((a, b) => a.sort_order - b.sort_order);
}

async function loadCollections({ source } = {}) {
  return source === 'supabase' ? collectionsFromSupabase(readEnv()) : collectionsFromJson();
}

async function loadSettings({ source, trade, identity, wantlist } = {}) {
  const env = readEnv();
  const fromDb = source === 'supabase' ? await settingsFromSupabase(env) : { tradeEnabled: true, identityEnabled: true, wantlistEnabled: true, perPage: Pagination.DEFAULT_PER_PAGE };
  if (wantlist === 'off') fromDb.wantlistEnabled = false;
  if (wantlist === 'on') fromDb.wantlistEnabled = true;
  if (identity === 'off') fromDb.identityEnabled = false;
  if (identity === 'on') fromDb.identityEnabled = true;
  if (trade === 'off') fromDb.tradeEnabled = false;
  if (trade === 'on') fromDb.tradeEnabled = true;
  if (!fromDb.identityEnabled) fromDb.tradeEnabled = false;   // trade relies on who Gio is (decision 0106)
  return fromDb;
}

async function loadTexts({ source } = {}) {
  return source === 'supabase' ? textsFromSupabase(readEnv()) : [];
}

// the genres and tags hidden in the shop (decision 0297), for what is not a product: { ids, names: { genre, tag } }
// (names lower case). The local JSON build has none.
async function loadHidden({ source } = {}, fetchImpl = fetch) {
  const out = { ids: new Set(), names: { genre: new Set(), tag: new Set() } };
  if (source !== 'supabase') return out;
  const env = readEnv();
  for (const [table, kind] of [['genres', 'genre'], ['tags', 'tag']]) {
    const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${table}?select=id,name&hidden=is.true`, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' }
    });
    if (res.status === 400) continue;   // before migration 0062
    if (!res.ok) throw new Error(`Supabase ${table}: ${res.status} ${await res.text()}`);
    (await res.json()).forEach((x) => { out.ids.add(x.id); out.names[kind].add(x.name.toLowerCase()); });
  }
  return out;
}

// admin → Settings → Test records (decision 0326): the site_texts row `test.records` = { hidden: true } leaves every
// Test import record out of the build. No row = shown, as before.
const TEST_RECORDS_KEY = 'test.records';
function testRecordsHidden(texts) {
  const row = (texts || []).find((r) => r.key === TEST_RECORDS_KEY);
  return !!(row && row.value && row.value.hidden === true);
}

async function loadHomeLinks({ source, texts } = {}) {
  return source === 'supabase' ? homeLinksFromSupabase(readEnv(), texts) : [];
}

// Photo sizes (decision 0108): which photos have their smaller copies in storage. One HEAD per photo, on the copy the
// admin uploads last (images.js → lastKey): when it is there, they all are. A photo without them (uploaded before
// 2026-11-17 and not yet made in admin → Settings → Photo sizes) keeps its single file: never a broken image.
// Sets product.sized = the photo URLs that have copies (pages/shell.js → imageOf).
async function markSized(products, fetchImpl = fetch) {
  const urls = [...new Set(products.flatMap((p) => [p.release.cover, ...p.copy.photos]).filter(Images.hasSizes))];
  const found = new Set();
  let next = 0, failed = 0;
  async function worker() {
    while (next < urls.length) {
      const u = urls[next++];
      try {
        const res = await fetchImpl(Images.sizedKey(u, Images.WIDTHS[Images.WIDTHS.length - 1]), { method: 'HEAD', signal: AbortSignal.timeout(8000) });
        if (res.ok) found.add(u);
      } catch (e) { failed++; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, urls.length) }, worker));
  for (const p of products) p.sized = [p.release.cover, ...p.copy.photos].filter((u) => found.has(u));
  return { photos: urls.length, sized: found.size, failed };
}

async function loadProducts(site, { source } = {}) {
  const env = readEnv();
  const useDb = source !== 'json' && env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY;
  if (source === 'supabase' && !useDb) throw new Error(`--source=supabase needs ${path.relative(process.cwd(), ENV_FILE)}`);
  const products = useDb ? await fromSupabase(env, site) : fromJson();
  if (useDb) {
    const m = await markSized(products);
    console.log(`photo sizes: ${m.sized} of ${m.photos} photos have smaller copies` + (m.failed ? ` (${m.failed} not reachable)` : ''));
  }
  return { products, source: useDb ? 'supabase' : 'json' };
}

module.exports = { TEST_RECORDS_KEY, testRecordsHidden, loadProducts, loadCollections, loadHomeLinks, loadHidden, homeLinksFromSupabase, HOME_LINKS_KEY, collectionsFromSupabase, markSized, loadSettings, loadTexts, settingsFromSupabase, textsFromSupabase, readEnv, effectiveStatus, toProduct, nameOf, byListingOrder, mediaUrlFor, fromSupabase, familiesOf };
