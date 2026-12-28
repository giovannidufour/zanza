// supabase/functions/trade-offer — a trade offer from the storefront (decision 0068, Figma page `Trade`).
// The offer page (/products/<slug>/offer/) posts JSON here; the function checks it and emails it to Gio (Reply-To =
// the trader) with a verification phrase, returned to the page too (decision 0070). Nothing is stored (MVP: no table, no migration).
// Called by the browser: deploy with Verify JWT OFF; abuse limits = allowed origins, honeypot, size caps, the listing
// must be an available trade copy.
// Secrets (Supabase → Edge Functions → Secrets): RESEND_API_KEY, MAIL_FROM, SHOP_URL, STORE_NAME (shared with
// notify-back-in-stock) + OFFER_TO (Gio's address, never in code). Optional ALLOWED_ORIGINS: comma-separated extra
// origins (e.g. a preview URL). SUPABASE_URL and SUPABASE_ANON_KEY are set by Supabase.
const env = (k: string) => Deno.env.get(k) ?? "";
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const GRADES = ["M", "NM", "NM-", "EX+", "EX", "EX-", "VG+", "VG", "VG-", "G+", "G", "G-", "F"];
// Gio 2026-11-13: the conversation is by email (Reply-To = the trader); the profiles only prove who they are.
// decision 0070: a short phrase the trader sends Gio from their Discogs and from their Instagram/Facebook, so Gio knows
// the profiles are theirs. Gio: "we are humans, not computers" → two friendly words, not a code. Easy to spell, nothing
// that could read as a drug, religion or politics. Starting lists 48 × 48 = 2304 phrases: plenty for a few offers a week (it only
// pairs a message with an offer, it is not a secret). Not stored: it is in Gio's email and on the trader's screen.
const PHRASE_ADJECTIVES = [
  "golden", "mellow", "sunny", "heavy", "deep", "sweet", "easy", "lucky", "humble", "steady", "rolling", "gentle",
  "bright", "warm", "happy", "quiet", "rocking", "lively", "silver", "crystal", "early", "midnight", "tropical", "sunday",
  "smooth", "solid", "bold", "rare", "dusty", "classic", "fresh", "cool", "kind", "proud", "brave", "merry",
  "calm", "slow", "loud", "little", "big", "lazy", "velvet", "summer", "morning", "green", "red", "blue",
];
const PHRASE_NOUNS = [
  "riddim", "bassline", "dubplate", "vinyl", "groove", "melody", "harmony", "horn", "drum", "echo", "needle", "turntable",
  "crate", "sleeve", "label", "pressing", "record", "speaker", "island", "sunrise", "sunset", "breeze", "mango", "coconut",
  "lion", "dove", "palm", "river", "mountain", "garden", "market", "dance", "session", "tune", "chorus", "version",
  "selector", "singer", "guitar", "organ", "piano", "trumpet", "saxophone", "harbour", "beach", "rainbow", "lantern", "kite",
];
const pick = (list: string[]) => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];
// Gio edits the passwords in admin → Content → Trade passwords (site_texts trade.passwords): usePairs +
// passwordFirst / passwordSecond (one word from each), useWhole + passwordWhole (complete passwords, used as they
// are); each list = rows { word, on }, unticked rows left out. Both kinds on = either kind, half the time each. Nothing usable
// (no row, nothing ticked, empty lists, a database error) = the built-in pairs above; keep them equal to the defaults
// in packages/content/content.js.
// a list is rows { word, on } (admin rows with a checkbox each); a plain comma string (first version) still works
const words = (v: unknown) => (Array.isArray(v) ? v.filter((w) => w && w.on !== false).map((w) => w.word) : String(v ?? "").split(/[,\n]/))
  .map((w) => String(w ?? "").trim().replace(/\s+/g, " ").slice(0, 40)).filter(Boolean);
const rand = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
async function passwordSettings() {
  const key = env("SUPABASE_ANON_KEY");
  // admin → Content → Trade passwords (site_texts trade.passwords); before that page saves once, short.trade (PR #455)
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/site_texts?select=key,value&key=in.(trade.passwords,short.trade)`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
    .catch(() => null);
  // deno-lint-ignore no-explicit-any
  const rows: any[] = r && r.ok ? await r.json().catch(() => []) : [];
  const row = rows.find((x) => x.key === "trade.passwords") || rows.find((x) => x.key === "short.trade");
  // deno-lint-ignore no-explicit-any
  const v: any = (row && row.value) || {};
  const first = words(v.passwordFirst), second = words(v.passwordSecond);
  return {
    pairs: v.usePairs !== false, whole: v.useWhole === true ? words(v.passwordWhole) : [],
    first: first.length ? first : PHRASE_ADJECTIVES, second: second.length ? second : PHRASE_NOUNS,
  };
}
const makePhrase = async () => {
  const s = await passwordSettings();
  // both kinds ticked = heads or tails between them, so a short whole list is not drowned by the pairs
  const useWhole = s.whole.length > 0 && (!s.pairs || rand(2) === 0);
  return useWhole ? pick(s.whole) : `${pick(s.first)} ${pick(s.second)}`;
};
const MAX_RECORDS = 5;

function allowedOrigin(origin: string | null) {
  if (!origin) return null;
  const shop = env("SHOP_URL").replace(/\/$/, "");
  const extra = env("ALLOWED_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean);
  let host = "";
  try { host = new URL(shop).host; } catch { /* no shop url */ }
  // the shop, its Cloudflare Pages branch previews (<branch>.<project>.pages.dev), and the listed extras
  if (origin === shop || extra.includes(origin)) return origin;
  if (host.endsWith(".pages.dev") && /^https:\/\/[a-z0-9-]+\./.test(origin) && origin.endsWith("." + host)) return origin;
  return null;
}

// the trade switch (admin → Settings, migration 0023, decision 0102): while trade is off this function refuses every
// request, with an answer that does not name trade. No shop_settings table yet (migration not applied) = on.
// A database error = off: better no offer than one the shop no longer shows.
async function tradeEnabled() {
  const key = env("SUPABASE_ANON_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/shop_settings?select=trade_enabled`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
    .catch(() => null);
  if (!r) return false;
  if (r.status === 404) return true;
  if (!r.ok) return false;
  const rows = await r.json().catch(() => []);
  return !rows[0] || rows[0].trade_enabled !== false;
}

const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
type Rec = { record: string; media: string; sleeve: string; release: string };

Deno.serve(async (req) => {
  const origin = allowedOrigin(req.headers.get("origin"));
  const cors: Record<string, string> = origin
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", Vary: "Origin" }
    : {};
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response(null, { status: origin ? 204 : 403, headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  if (!origin) return json({ error: "Not allowed." }, 403);
  if (!(await tradeEnabled())) return json({ error: "Not found." }, 404);
  for (const k of ["RESEND_API_KEY", "MAIL_FROM", "SHOP_URL", "OFFER_TO"]) if (!env(k)) return json({ error: "Offers not configured." }, 500);
  if (Number(req.headers.get("content-length") || 0) > 20000) return json({ error: "Too long." }, 413);

  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  if (clip(b.website, 200)) return json({ ok: true, phrase: await makePhrase() });   // honeypot: pretend it went through

  const slug = clip(b.listing, 200);
  const records = (Array.isArray(b.records) ? b.records : []).slice(0, MAX_RECORDS).map((r: Record<string, unknown>) => ({
    record: clip(r.record, 300), media: clip(r.media, 4), sleeve: clip(r.sleeve, 4),
    // Discogs release id when the trader picked one in "Which record" (decision 0069)
    release: /^\d{1,10}$/.test(clip(r.release, 12)) ? clip(r.release, 12) : "",
  }));
  const offer = {
    pitch: clip(b.pitch, 2000), about: clip(b.about, 2000),
    discogs: clip(b.discogs, 100), instagram: clip(b.instagram, 100), facebook: clip(b.facebook, 200),
    inPerson: b.inPerson === true,
    email: clip(b.email, 200),
  };
  const bad = !slug || !records.length || records.some((r: Rec) =>
      !r.record || !GRADES.includes(r.media) || (r.sleeve && r.sleeve !== "none" && !GRADES.includes(r.sleeve))) ||
    !offer.about || !offer.discogs || !(offer.instagram || offer.facebook) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(offer.email);
  if (bad) return json({ error: "Missing or invalid fields." }, 422);

  // the listing must be a trade copy that is open to offers (public view, migration 0004)
  const q = `${env("SUPABASE_URL")}/rest/v1/listing_availability?select=slug,section,status&slug=eq.${encodeURIComponent(slug)}`;
  const lr = await fetch(q, { headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: `Bearer ${env("SUPABASE_ANON_KEY")}` } });
  const rows = lr.ok ? await lr.json() : [];
  const listing = rows[0];
  if (!listing || listing.section !== "trade" || listing.status !== "available") return json({ error: "This record is not open to offers." }, 409);

  const shop = env("SHOP_URL").replace(/\/$/, "");
  const href = `${shop}/products/${slug}/`;
  const discogsUrl = offer.discogs ? `https://www.discogs.com/user/${encodeURIComponent(offer.discogs.replace(/^@/, ""))}` : "";
  const igUrl = offer.instagram ? `https://www.instagram.com/${encodeURIComponent(offer.instagram.replace(/^@/, ""))}/` : "";
  // a profile link (facebook.com/…) is kept as typed; a bare username becomes a link
  const fbUrl = !offer.facebook ? "" : /^https?:\/\/([a-z0-9-]+\.)*facebook\.com\//i.test(offer.facebook) ? offer.facebook
    : /^[\w.]+$/.test(offer.facebook.replace(/^@/, "")) ? `https://www.facebook.com/${offer.facebook.replace(/^@/, "")}` : "";
  const phrase = await makePhrase();
  const proof = `Phrase: "${phrase}". The offer is theirs only when this phrase reaches you from their Discogs AND their Instagram or Facebook.`;
  const releaseUrl = (r: Rec) => (r.release ? `https://www.discogs.com/release/${r.release}` : "");
  const recLine = (r: Rec, i: number) =>
    `${i + 1}. ${r.record} (record ${r.media}${r.sleeve ? `, cover ${r.sleeve === "none" ? "none" : r.sleeve}` : ""})${r.release ? ` ${releaseUrl(r)}` : ""}`;
  const text = [
    `New trade offer for ${href}`,
    "", proof, "",
    "Offered:", ...records.map(recLine),
    "", `Pitch: ${offer.pitch || "-"}`,
    "", `About them: ${offer.about}`,
    `Discogs: ${discogsUrl || "-"}`, `Instagram: ${igUrl || "-"}`, `Facebook: ${fbUrl || offer.facebook || "-"}`,
    `Meet in person: ${offer.inPerson ? "yes, they'd rather" : "-"}`, `Email: ${offer.email}`,
    "", "Reply to this email to answer them, once the phrase has arrived from their profiles.",
  ].join("\n");
  const link = (u: string) => (u ? `<a href="${escapeHtml(u)}">${escapeHtml(u)}</a>` : "-");
  const html = `<p>New trade offer for <a href="${escapeHtml(href)}">${escapeHtml(href)}</a></p>` +
    `<p><strong>Phrase: “${escapeHtml(phrase)}”</strong><br>The offer is theirs only when this phrase reaches you from their Discogs AND their Instagram or Facebook.</p>` +
    `<p><strong>Offered</strong><br>${records.map((r: Rec, i: number) => escapeHtml(recLine({ ...r, release: "" }, i)) + (r.release ? ` ${link(releaseUrl(r))}` : "")).join("<br>")}</p>` +
    `<p><strong>Pitch</strong><br>${escapeHtml(offer.pitch || "-").replace(/\n/g, "<br>")}</p>` +
    `<p><strong>About them</strong><br>${escapeHtml(offer.about).replace(/\n/g, "<br>")}</p>` +
    `<p>Discogs: ${link(discogsUrl)}<br>Instagram: ${link(igUrl)}<br>Facebook: ${fbUrl ? link(fbUrl) : escapeHtml(offer.facebook || "-")}<br>Meet in person: ${offer.inPerson ? "yes, they'd rather" : "-"}<br>Email: ${escapeHtml(offer.email)}</p>` +
    `<p>Reply to this email to answer them, once the phrase has arrived from their profiles.</p>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("MAIL_FROM"), to: env("OFFER_TO"), reply_to: offer.email,
      subject: `Trade offer “${phrase}”: ${slug} (${offer.discogs})`, text, html,
    }),
  });
  if (!res.ok) return json({ error: "Could not send." }, 502);
  return json({ ok: true, phrase });
});
