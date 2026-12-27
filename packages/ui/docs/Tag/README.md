# Tag

A static label chip (`Tag`, Figma `tag item`) and a wrapping list of them (`TagGroup`, Figma `tag group`). A tag with `href` is a link and has hover / pressed / focus states (decision 0292); without `href` it never shows a state. Figma's `orientation` axis is not ported (both variants are horizontal).

## API

<!-- api: TagProps TagGroupProps -->
<!-- generated from components.d.ts by build-docs.js: edit the .d.ts, not this table -->
### Tag

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `kind` | `"genre" \| "tag"` | `genre` | Figma: `kind`. genre = a genre (surface-support-1), tag = one of the shop's own tags (surface-support-2, decision 0278). |
| `state` | `"default" \| "hover" \| "pressed" \| "focus"` | `default` | Figma: `state`. Forces an interaction state for docs; in the page hover / pressed / focus come from :hover / :active / :focus-visible on a tag with `href` (decision 0292). |
| `href` | `string` |  | Renders the tag as a link (&lt;a>). Hover = tag-overlay-hover, pressed = tag-overlay-pressed over the kind colour, keyboard focus = 2px tag-border-focus ring inside (decision 0292). |
| `size` | `"extra-small" \| "small" \| "medium" \| "large"` | `small` | Figma: `size`. extra-small = 18px, small = 22px, medium = 24px, large = 28px. |
| `children` * | `ReactNode` |  | Label text. Figma: `Label`. |

### TagGroup

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` * | `ReactNode` |  | &lt;Tag> elements; wraps, gap 4. Figma: slot `tags`. |

`*` required.
<!-- /api -->

## Tokens

Background `surface-support-1` (kind genre) / `surface-support-2` (kind tag) · text `text-strong` · state layer over the background `tag-overlay-default` / `tag-overlay-hover` / `tag-overlay-pressed` · focus ring (2px inside) `tag-border-focus`.

## Dimensions (Figma)

| size | height | padding (v / h) | type |
| --- | --- | --- | --- |
| extra-small | 18 | 2 / 4 | body-extra-small |
| small | 22 | 4 / 8 | body-extra-small |
| medium | 24 | 4 / 8 | body-small |
| large | 28 | 4 / 8 | body-medium |

Group gap 4.
