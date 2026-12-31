'use strict';
// The home's Listen (decisions 0355, 0362): the links Gio sets in admin → Content → Home → Listen (SoundCloud, YouTube,
// Mixcloud), read at build. For each link the platform's public oEmbed gives the title and the account name, so the
// card shows them without the visitor's browser asking the platform anything (no cookies until Play). A SoundCloud share
// link from the app (on.soundcloud.com) is followed to the page it points to. No network or an error = a title made
// from the address: the build never fails for it.
const Content = require('../../../packages/content/content.js');

// SoundCloud's classic player, 166 high (decision 0305): no comments / reposts / related. auto_play: the iframe loads
// only when the visitor presses our Play, so it starts at once (the same for every platform).
function soundcloudSrc(url) {
  const q = new URLSearchParams({ url, color: '#000000', auto_play: 'true', hide_related: 'true', show_comments: 'false',
    show_user: 'true', show_reposts: 'false', show_teaser: 'false', visual: 'false' });
  return `https://w.soundcloud.com/player/?${q}`;
}
// YouTube from its privacy-enhanced host (youtube-nocookie.com): a video, a playlist, or a video inside a playlist
function youtubeParts(url) {
  const u = new URL(url);
  let id = null;
  if (u.hostname === 'youtu.be') id = u.pathname.slice(1, 12);
  else if (u.pathname === '/watch') id = u.searchParams.get('v');
  else { const m = u.pathname.match(/^\/(shorts|live)\/([\w-]{11})/); if (m) id = m[2]; }
  return { id, list: u.searchParams.get('list') };
}
function youtubeSrc(url) {
  const { id, list } = youtubeParts(url);
  const q = new URLSearchParams({ autoplay: '1', rel: '0' });
  if (list) q.set('list', list);
  return `https://www.youtube-nocookie.com/embed/${id || 'videoseries'}?${q}`;
}
// Mixcloud's widget, the classic one (120 high), light, no cover
function mixcloudSrc(url) {
  const feed = new URL(url).pathname.replace(/\/?$/, '/');
  const q = new URLSearchParams({ feed, hide_cover: '1', light: '1', autoplay: '1' });
  return `https://player-widget.mixcloud.com/widget/iframe/?${q}`;
}
const PLAYER = { soundcloud: soundcloudSrc, youtube: youtubeSrc, mixcloud: mixcloudSrc };
const OEMBED = {
  soundcloud: (u) => `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(u)}`,
  youtube: (u) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`,
  mixcloud: (u) => `https://app.mixcloud.com/oembed/?format=json&url=${encodeURIComponent(u)}`
};

// a title made from the address: SoundCloud / Mixcloud "rhythm-is-at-large" → "Rhythm Is At Large", account = the
// first path part; YouTube has no words in its addresses
function fromAddress(url, platform = Content.listenProvider(url)) {
  if (platform === 'youtube') return { user: '', title: youtubeParts(url).id ? 'Video' : 'Playlist' };
  if (/on\.soundcloud\.com/.test(url)) return { user: '', title: 'Mix' };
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

async function canonical(url, platform, fetchImpl) {
  if (platform !== 'soundcloud') return url;
  if (!/^https:\/\/on\.soundcloud\.com\//.test(url)) return url.replace(/^https:\/\/(www\.|m\.)soundcloud\.com/, 'https://soundcloud.com');
  const res = await withTimeout(fetchImpl, url, { redirect: 'follow' });
  const to = (res.url || '').split('?')[0];
  return Content.listenProvider(to) === 'soundcloud' && !/on\.soundcloud\.com/.test(to) ? to : url;
}

function item(platform, url, a) {
  return { platform, platformName: Content.LISTEN_PLATFORMS[platform], url, src: PLAYER[platform](url), user: a.user, title: a.title };
}

async function one(url, fetchImpl) {
  const platform = Content.listenProvider(url);
  let page = url;
  try {
    page = await canonical(url, platform, fetchImpl);
    const res = await withTimeout(fetchImpl, OEMBED[platform](page));
    if (!res.ok) throw new Error(`oEmbed ${res.status}`);
    const o = await res.json();
    const user = String(o.author_name || '').trim();
    // SoundCloud / Mixcloud titles read "Rhythm Is At Large by giouann": the account is shown on its own line
    let title = String(o.title || '').trim();
    if (user && title.toLowerCase().endsWith(' by ' + user.toLowerCase())) title = title.slice(0, -(' by ' + user).length).trim();
    return item(platform, page, { user, title: title || fromAddress(page, platform).title });
  } catch (e) {
    console.warn(`listen: ${url}: ${e.message || e} (title from the address)`);
    return item(platform, page, fromAddress(page, platform));
  }
}

// texts = site.texts (resolved); offline = no network (tests, --offline)
async function loadListen(texts, { fetchImpl = globalThis.fetch, offline = false } = {}) {
  const urls = Content.listenShown(((texts || {})['short.home'] || {}).listen);
  if (offline || !fetchImpl) return urls.map((u) => item(Content.listenProvider(u), u, fromAddress(u)));
  return Promise.all(urls.map((u) => one(u, fetchImpl)));
}

module.exports = { loadListen, soundcloudSrc, youtubeSrc, mixcloudSrc, fromAddress };
