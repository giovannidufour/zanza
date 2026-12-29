// supabase/functions/order-shipped — admin → Orders → Mark as shipped: the email to the buyer (decision 0354).
// POST { id } with the admin's session (Verify JWT ON). The order is read AS THE ADMIN (RLS orders_admin: is_admin()),
// so anyone else finds nothing. Sent only when the order is shipped AND has a tracking number (Gio 2026-12-29: the admin
// asks for it before Mark as shipped; the admin stores the number, not the carrier, so there is no tracking link). → { ok, emailed }.
// The order confirmation (stripe-webhook) promises this email: "I'll email you the tracking number when it ships."
// Secrets: RESEND_API_KEY, MAIL_FROM, SHOP_URL, STORE_NAME (shared), ADMIN_ORIGINS (as offer-decide).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string) => Deno.env.get(k) ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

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
  if (!env("RESEND_API_KEY") || !env("MAIL_FROM")) return json({ error: "Email not configured." }, 500);

  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  if (!UUID.test(String(b.id ?? ""))) return json({ error: "Bad request." }, 400);

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
  const { data: o, error } = await db.from("orders").select("id, email, status, tracking_number").eq("id", b.id).maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!o) return json({ error: "Order not found." }, 404);
  if (o.status !== "shipped") return json({ error: "The order is not shipped." }, 409);
  const tracking = String(o.tracking_number ?? "").trim();
  if (!tracking) return json({ error: "Add the tracking number first." }, 409);
  if (!o.email) return json({ ok: true, emailed: false });

  const store = env("STORE_NAME") || "HIGHMUZIK";
  const shop = env("SHOP_URL").replace(/\/$/, "");
  const ref = String(o.id).slice(0, 8).toUpperCase();
  const text = [
    `Your order ${ref} is on its way.`, "",
    `Tracking number: ${tracking}`, "",
    `Your orders: ${shop}/account/`, "",
    "Questions? Just reply to this email.", "", `Gio (${store})`,
  ].join("\n");
  const html = `<p>Your order <strong>${ref}</strong> is on its way.</p>` +
    `<p>Tracking number: ${escapeHtml(tracking)}</p>` +
    `<p>Your orders: <a href="${escapeHtml(shop)}/account/">${escapeHtml(shop.replace(/^https?:\/\//, ""))}/account/</a></p>` +
    `<p>Questions? Just reply to this email.</p><p>Gio (${escapeHtml(store)})</p>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("MAIL_FROM"), to: o.email, subject: `${store}: order ${ref} shipped`, text, html }),
  });
  if (!res.ok) console.error("Resend", res.status, await res.text());
  return json({ ok: true, emailed: res.ok });
});
