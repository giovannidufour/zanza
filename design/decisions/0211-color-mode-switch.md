# 0211 — Color mode switch: the `_config` modes in code, picked in admin → Settings

`2026-12-06` · superseded by 0213 · Figma BACKEND → Settings → `color mode setting` (2653:49869), screen "Settings - desktop · color mode" (2653:49920)

**Context.** Gio tests palettes by editing only the Figma collection `_config` (accent, support-1), one mode per palette, and wants to see them on staging without a code change each time.
**Decision.**
- `tokens.json` → `color.configModes` lists every mode of `_config` (Figma modeId + name). The first is Figma's default and stays `:root`. The config tokens (`accent`, `support-1`) keep `value` = the default mode and get `config: { <modeId>: value }` for the others.
- `build-tokens.js` emits one `:root[data-config="<modeId>"]` block per other mode, redeclaring only the config tokens. Every semantic token that aliases them follows.
- The id is Figma's modeId, not the name: Gio may rename modes, and the saved choice keeps working. A renamed mode only changes its label on the next export.
- The choice is the `site_texts` row `setting.color_mode` = `{ mode: <modeId> }`, saved with `admin_set_text`, which already rebuilds the shop. No migration.
- The shop build writes `data-config` on `<html>` of every page (default: no attribute). Unknown id (mode deleted in Figma) = the default. `--config=<modeId>` overrides it for a local check.
- Admin → Settings → Color mode: a RadioGroup, one radio per mode with its accent and support hex in the label (no swatches: not in Figma).
- Dark accents (Mode 3, Blanca) keep black ink: white ink is the `color` mode `frontend-dark` (0197, separate axis).
**Rule.** A new or changed `_config` mode in Figma = re-export it into `tokens.json` → `configModes` + the config tokens' `config`; nothing else to touch.
**Where.** `packages/ui/tokens.json`, `packages/ui/build-tokens.js`, `apps/storefront/build.js` (`site.colorMode`), `apps/admin/build.js` (`configModes`), `apps/admin/admin.js` (`Settings`).
