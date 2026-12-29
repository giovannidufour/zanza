# 0354 — Mark as shipped emails the buyer

`2026-12-29` · accepted (Gio approved the copy of email P in thread "Improve transactional emails"; built on the coordinator's go-ahead) · applies [0353](0353-transactional-email-voice.md) · Figma: page `Emails`, frame P

**Context.** The order confirmation says "I'll email you the tracking number when it ships", but admin → Orders → *Mark as shipped* only changed the order's status: nothing reached the buyer. The sign-in code email lived only in the Supabase dashboard.
**Decision.** *Mark as shipped* calls the Edge Function `order-shipped` (admin session, Verify JWT ON), which reads the order as the admin and sends "HIGHMUZIK: order 1A2B3C4D shipped": "Your order 1A2B3C4D is on its way.", "Tracking number: …" (only when typed; the admin stores no carrier, so no link), "Your orders: highmuzik.com/account/", "Questions? Just reply to this email.", "Gio (HIGHMUZIK)". The admin line says whether the email went out; if not, Gio writes by hand. *Save tracking* on a shipped order sends nothing; *Mark as not shipped* then *Mark as shipped* sends again. The two Supabase Auth templates (Magic link or OTP, Confirm sign up) are copied into `supabase/templates/` as they are live.
**Rule.** A customer-visible status change that the emails promise sends its own email; a template that lives in a dashboard has a copy in the repo.
**Where.** `supabase/functions/order-shipped/index.ts` (new: deploy from the dashboard, Verify JWT ON, secrets as offer-decide), `apps/admin/admin.js` (OrderDetail `setShipped`), `supabase/templates/*.html`.
