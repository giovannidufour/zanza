// apps/storefront/test-shop/worker.js: the test shop's password (_context/test-shop.md).
// The test build copies it to dist/_worker.js (Cloudflare Pages advanced mode): every request of store-test passes
// here first. One shared password, given by Gio to his friends; any user name is accepted. The browser asks once
// and then sends it with every request of the site (pages, scripts, fetches).
// Pages secret: TEST_SHOP_PASSWORD (store-test → Settings → Variables and secrets). Not set = nobody gets in.
// Never indexed: every answer carries X-Robots-Tag noindex (the _headers file is not applied in advanced mode).

const REALM = 'HIGHMUZIK test shop';

async function digest(text) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
}

// compares two digests in constant time, so the answer's timing says nothing about the password
async function samePassword(given, expected) {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);   // Cloudflare Workers
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function passwordFrom(request) {
  const header = request.headers.get('Authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) return null;
  let decoded = '';
  try { decoded = atob(encoded); } catch { return null; }
  const colon = decoded.indexOf(':');
  return colon === -1 ? null : decoded.slice(colon + 1);
}

function withNoindex(response) {
  const out = new Response(response.body, response);
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

export default {
  async fetch(request, env) {
    const expected = env.TEST_SHOP_PASSWORD;
    if (!expected) return withNoindex(new Response('The test shop is closed.', { status: 503 }));
    const given = passwordFrom(request);
    if (given !== null && await samePassword(given, expected)) return withNoindex(await env.ASSETS.fetch(request));
    return withNoindex(new Response('This is a private test shop. Ask Gio for the password.', {
      status: 401,
      headers: { 'WWW-Authenticate': `Basic realm="${REALM}", charset="UTF-8"`, 'Cache-Control': 'no-store' },
    }));
  },
};
