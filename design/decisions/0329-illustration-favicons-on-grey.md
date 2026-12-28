# 0329 — Favicons and avatars = the illustration on grey; no "HM" anywhere

`2026-12-28` · accepted (Gio: "ora che sto usando di nuovo il loghetto … vorrei che venisse aggiornato in vari posti: gmail account, favicon, youtube", "su sfondo grigio", "non usare mai più HM, non mi piace") · Figma: component set `favicon` (page `assets`, 2407:22536), `zanza logo` (2558:14); `logo mark` renamed `logo mark (DEPRECATED)`. Supersedes the square-use part of 0183 and of 0185; refines 0127

**Context.** 0183 gave every square use the `logo mark` "HM" monogram; 0185 kept the old illustration for the ZANZA platform only. The home already shows the illustration again (0306, 0320) and Gio does not like the monogram.
**Decision.**
- Every square brand use (shop, staging, admin, coming-soon favicons and apple-touch icons; the shop Google account and YouTube avatars) shows the illustration (`zanza logo`, the same image as `home-illustration.png`) on **grey** = `_config` → `accent` (#cfd1de, the shop page ground of 0213).
- Environments (0127) keep one rule each: live = grey ground, black figures; staging = `_config` → `support-1` ground (#96e87b), black figures (Gio 2026-12-28: "la favicon su staging usala su sfondo support-1"); admin = negative, black ground and grey figures (Figma: `logo` on `white`, `invert` white in difference, `tint` accent in multiply).
- The YouTube banner (2048 × 1152) is the wordmark in its `logo` type=mega-raster version (Figma 2820:27451, Gio 2026-12-28) on the same grey.
- The Mac app (ZANZA, 0185) keeps its acid-green icon.
- Files: `favicon-<env>.svg` (the 128 px PNG embedded; the illustration is a 1-bit raster, there is no vector), `favicon-<env>-32.png`, `apple-touch-icon-<env>.png` (180) in `apps/storefront/public/`; avatar 1024 in project files `highmuzik-brand/`. The figures fill ~88% of the favicon, ~74% of the round avatars.
**Rule.** Never use the "HM" monogram (`logo mark`) again, in code, Figma or accounts. A square brand image = `zanza logo` on `accent`; the wordmark (`Logo`) stays for wide uses (header).
**Where.** `apps/storefront/public/favicon-*`, `apple-touch-icon-*`; `apps/storefront/build.js` (comment), `apps/storefront/site.json` → `liveHostsNote`.
