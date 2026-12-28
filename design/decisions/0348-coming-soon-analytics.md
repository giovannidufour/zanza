# 0348 — Analytics on the coming-soon page (highmuzik.com), apart from the shop

`2026-12-28` · accepted (Gio: "posso vedere analytics sul traffico che arriva su production?" → proposal to add PostHog to the coming soon, cookieless → "procedi") · amends [0131](0131-cookieless-analytics.md) · Figma: none (no visible UI)

**Context.** highmuzik.com shows the coming-soon page; PostHog (0131) ran only in the shop (staging), so there was no data on the real visitors: how many, from where (Instagram, Google, direct), how many sign up.
**Decision.**
- The coming-soon build loads the same `posthog.js` + `scripts/analytics.js` as the shop, same PostHog project and settings (cookieless 'always', memory persistence, no recordings, IP discarded). Only when `site.json` → `analytics.key` is set.
- Every event carries **`site`**: `coming_soon` there, `shop` in the shop (`HighmuzikAnalyticsConfig.site`). `$host` tells them apart too; filter by `site` in PostHog.
- Templates on the coming soon: `coming_soon`, `newsletter_confirm`, `legal` (from `body[data-template]`, the fallback of `template()`).
- New event `newsletter_confirmed` when the confirm link succeeds (shop and coming soon): the real signups, next to `newsletter_signup` (form sent).
- URLs sent to PostHog never keep the part after `#` (the confirm link carries its token there): `before_send` strips it from `$current_url`, `$referrer`, `$initial_current_url`, on both sites.
- The coming-soon Privacy gets a "Statistics" line and "statistics" among the providers.
- Owner opt-out as 0131: `?analytics=off` once per browser **and per host**, so Gio opens https://highmuzik.com/?analytics=off on each device.
**Rule.** Every site that loads `analytics.js` passes its own `site` name in `HighmuzikAnalyticsConfig`; nothing after `#` reaches PostHog.
**Where.** `apps/storefront/build-coming-soon.js`, `apps/storefront/scripts/analytics.js`, `apps/storefront/scripts/newsletter.js`, `apps/storefront/content/legal/privacy-coming-soon.md`, `.github/workflows/deploy-coming-soon.yml`.
