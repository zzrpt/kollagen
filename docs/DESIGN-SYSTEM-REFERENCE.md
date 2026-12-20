# Design system reference

Kollageen's implemented visual system is defined by the CSS, not by a separate design mockup:

- [`variables.css`](../src/css/variables.css): shared color, spacing, typography, shadow, radius, timing, layering, breakpoint, and component tokens.
- [`dark-mode.css`](../src/css/dark-mode.css): light/dark theme overrides.
- [`base.css`](../src/css/base.css): reset, global typography, and focus behavior.
- [`layout.css`](../src/css/layout.css): page and editor structure.
- [`components.css`](../src/css/components.css): shared controls and panels.
- [`landing.css`](../src/css/landing.css) and [`editor.css`](../src/css/editor.css): view-specific presentation.
- [`animations.css`](../src/css/animations.css): transitions and motion preferences.

The interface uses a dark default presentation with a user-selectable light theme. The theme preference is stored locally when browser storage is available. The editor uses a canvas workspace with contextual controls, side panes, and dialogs rather than the persistent thumbnail/sidebar layout described in early proposals.

For current token names and maintenance guidance, see [Design tokens](./DESIGN-TOKENS.md). Do not use the older palette and component measurements from the initial design drafts as implementation requirements.
