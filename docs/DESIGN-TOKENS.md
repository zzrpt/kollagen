# Design tokens

The current look is defined in [`src/css/theme.css`](../src/css/theme.css). Use these tokens in new styles instead of copying values.

| Token | Use |
| --- | --- |
| `--paper` | Page and workspace background |
| `--panel`, `--panel-shadow` | Dock, trays, cards and dialogs |
| `--surface` | Raised part of a segmented control |
| `--ink`, `--ink-soft` | Primary and secondary text; `--ink` also fills primary and selected controls |
| `--ink-wash`, `--ink-line` | Quiet control fill; hairlines, tracks and hover fill |
| `--print`, `--print-shadow` | The artwork's paper edge and depth |
| `--focus` | Keyboard focus outline |
| `--scrim` | Backdrop behind dialogs |
| `--font-display` | Jost, for headings, labels and buttons. Small supporting text uses `--font-sans` |
| `--settle`, `--glide` | Easing for controls that respond; easing for photos that travel |

Light values are set on `body[data-theme]` and dark values on `body[data-theme="dark"]`. Text on an `--ink` fill uses `--paper`, so it stays readable in both themes.

## Older tokens

[`variables.css`](../src/css/variables.css) and [`dark-mode.css`](../src/css/dark-mode.css) still supply spacing, type sizes, radii, durations and z-index values to the older component styles. `theme.css` maps their color names (`--bg-*`, `--text-*`, `--border-color`, `--color-primary-500` and similar) to the current palette. Prefer the names in the table above for new work.

The CSS files are authoritative if a value and this page disagree.
