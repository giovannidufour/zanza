// supabase/functions/offer-decide — admin → Offers: Accept / Decline a pending offer (migration 0034, decision 0158).
// POST { id, accept: true|false, message?: "…" } with the admin's session (Verify JWT ON). admin_offer_decide runs AS THE ADMIN (it
// checks is_admin()): accept → the copy goes Reserved for 48 h and the offer gets its payment link; decline → declined.
// Then the email to the buyer: the link that puts the record in their Bag (SHOP_URL/offer/pay/?t=…, decision 0186) or a
// polite no, with Gio's own message when he wrote one in the Decline dialog (decision 0187, max 1000 characters, decline
// only). → { ok, status, emailed }.
// Secrets: RESEND_API_KEY, MAIL_FROM, SHOP_URL, STORE_NAME (shared), ADMIN_ORIGINS (as sign-upload).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string) => Deno.env.get(k) ?? "";
const euro = (cents: number) => `${(cents / 100).toFixed(2).replace(/\.00$/, "")}€`;   // as the shop: 25€, 15.50€
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const countryName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch { return code; } };
const berlin = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short", day: "numeric",
  month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) + " (Berlin time)";

// the admin's origins, as sign-upload: ADMIN_ORIGINS (comma separated), localhost for development
const ALLOWED_ORIGINS = (env("ADMIN_ORIGINS") || "https://admin.highmuzik.com,https://store-admin-3k1.pages.dev").split(",").map((s) => s.trim());
function allowedOrigin(origin: string | null) {
  if (!origin) return null;
  if (ALLOWED_ORIGINS.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin)) return origin;
  return null;
}

Deno.serve(async (req) => {
  const origin = allowedOrigin(req.headers.get("origin"));
  const cors: Record<string, string> = origin
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", Vary: "Origin" }
    : {};
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: origin ? 204 : 403, headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const auth = req.headers.get("authorization") ?? "";
  if (!auth) return json({ error: "Sign in." }, 401);

  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  if (!UUID.test(String(b.id ?? "")) || typeof b.accept !== "boolean") return json({ error: "Bad request." }, 400);
  // the optional message of the Decline dialog: plain text, line breaks kept, trimmed
  const message = typeof b.message === "string" ? b.message.replace(/\r\n?/g, "\n").trim().slice(0, 1000) : "";

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
  const { data: r, error } = await db.rpc("admin_offer_decide", { p_offer: b.id, p_accept: b.accept });
  if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 409);

  const store = env("STORE_NAME") || "HIGHMUZIK";
  const shop = env("SHOP_URL").replace(/\/$/, "");
  let text: string, subject: string;
  if (r.status === "accepted") {
    subject = `${store}: your offer for ${r.name} is accepted`;
    text = [`I accept your offer of ${euro(r.amount_cents)} for ${r.name}.`, "",
      `Open this link to put it in your Bag at that price: ${shop}/offer/pay/?t=${r.pay_token}`, "",
      "You can add other records and pay once, with one shipping.",
      `I'll hold the record for you until ${berlin(r.expires_at)}, then it goes back on sale. Shipping to ${countryName(r.country)} is added at checkout.`,
      "", "Questions? Just reply to this email.", "", `Gio (${store})`].join("\n");
  } else {
    subject = `${store}: your offer for ${r.name}`;
    text = [`Thanks for your offer of ${euro(r.amount_cents)} for ${r.name}. This time I'll pass.`, "",
      ...(message ? [message, ""] : []),
      `Other records: ${shop}/sale/`, "", `Gio (${store})`].join("\n");
  }
  let emailed = false;
  if (env("RESEND_API_KEY") && env("MAIL_FROM")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env("MAIL_FROM"), to: r.email, subject, text }),
    });
    emailed = res.ok;
    if (!res.ok) console.error("Resend", res.status, await res.text());
  }
  return json({ ok: true, status: r.status, expires_at: r.expires_at ?? null, emailed });
});
