# Design tokens

The source of truth for design tokens is [`src/css/variables.css`](../src/css/variables.css). Theme-specific overrides are in [`src/css/dark-mode.css`](../src/css/dark-mode.css); component and layout styles live in the other files under `src/css/`.

The token sheet defines:

- Color palettes and semantic colors, with shared UI variables such as `--bg-primary`, `--text-primary`, and `--border-color`.
- Spacing, typography, shadows, radii, transition durations/easing, z-index layers, breakpoints, and component sizes.
- Dark and light theme values consumed through CSS custom properties.

Use the existing custom properties in styles rather than copying values into new rules. The token file is authoritative; older standalone color tables and proposed values in historical design drafts are not.

Useful current token groups include:

```css
--color-primary-*
--color-neutral-*
--bg-*
--text-*
--border-color*
--spacing-*
--text-*
--duration-*
--ease-*
--radius-*
--shadow-*
--z-*
```

This reference intentionally avoids duplicating every value so it cannot silently drift from the CSS source.
