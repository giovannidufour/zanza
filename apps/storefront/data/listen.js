'use strict';
// The home's Listen (decision 0354): the SoundCloud links Gio sets in admin → Content → Home → Listen, read at build.
// For each link SoundCloud's public oEmbed gives the title and the account name, so the card shows them without the
// visitor's browser asking SoundCloud anything (no cookies until Play). A share link from the app (on.soundcloud.com)
// is followed to the page it points to. No network or a SoundCloud error = a title made from the address: the build
// never fails for it.
const Content = require('../../../packages/content/content.js');

// SoundCloud's classic player for a track or playlist page, 166 high (decision 0305): no comments / reposts / related.
// auto_play: the iframe loads only when the visitor presses our Play, so it starts at once.
function playerSrc(url) {
  const q = new URLSearchParams({ url, color: '#000000', auto_play: 'true', hide_related: 'true', show_comments: 'false',
    show_user: 'true', show_reposts: 'false', show_teaser: 'false', visual: 'false' });
  return `https://w.soundcloud.com/player/?${q}`;
}

// "rhythm-is-at-large" → "Rhythm Is At Large"; account = the first path part
function fromAddress(url) {
  const parts = new URL(url).pathname.split('/').filter(Boolean);
  const slug = parts[parts.length - 1] || '';
  const title = decodeURIComponent(slug).replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
  return { user: parts[0] || '', title: title || 'Mix' };
}

async function withTimeout(fetchImpl, url, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try { return await fetchImpl(url, Object.assign({}, opts, { signal: ctl.signal })); } finally { clearTimeout(t); }
}

async function canonical(url, fetchImpl) {
  if (!/^https:\/\/on\.soundcloud\.com\//.test(url)) return url.replace(/^https:\/\/(www\.|m\.)soundcloud\.com/, 'https://soundcloud.com');
  const res = await withTimeout(fetchImpl, url, { redirect: 'follow' });
  const to = (res.url || '').split('?')[0];
  return Content.isSoundCloudUrl(to) && !/on\.soundcloud\.com/.test(to) ? to : url;
}

async function one(url, fetchImpl) {
  let page = url;
  try {
    page = await canonical(url, fetchImpl);
    const res = await withTimeout(fetchImpl, `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(page)}`);
    if (!res.ok) throw new Error(`oEmbed ${res.status}`);
    const o = await res.json();
    const user = String(o.author_name || '').trim();
    // oEmbed titles read "Rhythm Is At Large by giouann": the account is shown on its own line
    let title = String(o.title || '').trim();
    if (user && title.toLowerCase().endsWith(' by ' + user.toLowerCase())) title = title.slice(0, -(' by ' + user).length).trim();
    return { url: page, src: playerSrc(page), user, title: title || fromAddress(page).title };
  } catch (e) {
    console.warn(`listen: ${url}: ${e.message || e} (title from the address)`);
    const a = /on\.soundcloud\.com/.test(page) ? { user: '', title: 'Mix' } : fromAddress(page);
    return { url: page, src: playerSrc(page), user: a.user, title: a.title };
  }
}

// texts = site.texts (resolved); offline = no network (tests, --offline)
async function loadListen(texts, { fetchImpl = globalThis.fetch, offline = false } = {}) {
  const urls = Content.listenShown(((texts || {})['short.home'] || {}).listen);
  if (offline || !fetchImpl) return urls.map((u) => ({ url: u, src: playerSrc(u), ...fromAddress(u.replace(/^https:\/\/on\./, 'https://')) }));
  return Promise.all(urls.map((u) => one(u, fetchImpl)));
}

module.exports = { loadListen, playerSrc, fromAddress };
