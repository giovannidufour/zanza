# 0212 — Temporary palette picker on staging

`2026-12-06` · superseded by 0213 · temporary · no Figma (a test tool, not part of the shop)

**Context.** Gio is choosing the final palette among the `_config` modes (0211). Admin → Settings → Color mode needs a rebuild (~2 min) for each try; he wants instant switching. This phase is temporary.
**Decision.**
- On every host not in `site.json` → `liveHosts` (staging, pages.dev, local), each shop page gets a native, unstyled `<select>` fixed bottom left (above the player) listing the `_config` modes.
- Picking a mode sets `data-config` on `<html>` at once, in this browser only (localStorage `hm-config`), and it carries over to every page. "Saved in admin" clears it and goes back to the admin's choice (the build's `data-config`).
- The script runs in `<head>`, so pages paint straight in the picked mode. The live host never gets it.
**Rule.** When the palette is final: remove `colorModePickerScript` from `apps/storefront/build.js` and this tool is gone (the admin setting of 0211 can stay or go with it).
**Where.** `apps/storefront/build.js` (`colorModePickerScript`, `page`).
