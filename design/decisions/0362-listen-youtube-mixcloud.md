# 0362 — Home Listen: YouTube and Mixcloud links too

**Date.** 2026-12-31 · **Status.** accepted · **Asked by.** Gio ("vorrei poter aggiungere in quella sezione il link non solo da SoundCloud, ma anche da altre piattaforme, ad esempio YouTube e Mixcloud") · **Changes.** [0355](0355-home-listen-from-admin.md) (which links)

**Decision.**
- Admin → Content → Shop → Home → Listen takes the page address of a **SoundCloud** track or playlist, a **YouTube** video, playlist, Short or youtu.be link, or a **Mixcloud** show. Embed codes and other sites are refused on Save. Still max 3 shown.
- Click-to-load stays (Gio asked why; answer: no request to the platform, so no cookies, before Play). The card names the platform ("Play loads YouTube's player."); title and account from each platform's oEmbed at build.
- On Play, each platform's own player: SoundCloud classic (166, the card's height), Mixcloud classic widget (120, light, no cover), YouTube 16:9 from youtube-nocookie.com, all autoplaying.
- Privacy names the three platforms.

**Rule.** Listen accepts only platforms with a player and an oEmbed we know (`listenProvider` in packages/content/content.js); a new one = a pattern there, a player URL and an oEmbed in apps/storefront/data/listen.js, its player size in components.css.

**Where.** `packages/content/content.js`, `apps/storefront/data/listen.js`, `packages/ui` ListenCard (`platform`), `scripts/site.js`, `content/legal/privacy.md`. Figma: `listen card` text prop `note`, admin `Content - desktop, Home`.
