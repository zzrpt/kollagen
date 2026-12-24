# Design system reference

## Principles

- **The artwork supplies the color.** The interface is neutral paper and ink; blue is reserved for focus and selection outlines.
- **One tool at a time.** Controls appear when needed and never cover the whole artwork.
- **Same place, same meaning.** A reset sits at the end of a tab row; a selected control is filled with ink.
- **Motion explains change.** Photos travel to new positions and trays open from the dock. Reduced-motion settings turn this off.

## Stylesheets

`src/index.html` loads four stylesheets, in this order:

| File | Responsibility |
| --- | --- |
| [`foundation.css`](../src/css/foundation.css) | Imports the older files (`variables`, `base`, `layout`, `components`, `animations`, `dark-mode`, `editor`, `sliders`) into the `foundation` cascade layer |
| [`theme.css`](../src/css/theme.css) | Typeface, palette and easing ([tokens](./DESIGN-TOKENS.md)) |
| [`landing.css`](../src/css/landing.css) | Start page |
| [`studio.css`](../src/css/studio.css) | Editor, trays, photo tools and dialogs |

Unlayered rules always beat layered ones, whatever their specificity. This has one important consequence: setting `display`, `background` or `color` in `studio.css` also overrides older **state** rules, such as a hidden element or a pressed icon. When restyling an element, restate its hidden, checked, pressed, expanded and hover states.

The foundation files still contain some rules that no longer apply. They are overridden and can be removed gradually.

## Editor components

| Component | Notes |
| --- | --- |
| Top bar (`.studio-bar`) | Home, undo, redo, View and Save |
| Dock (`.dock`) | Opens tools. `aria-expanded` marks the open one |
| Tray (`.tray`) | Controls for one tool. Its measured height is published as `--tray-height`, which makes room for it below the artwork |
| Photo tools (`.photo-tools`) | Toolbar placed outside the selected photo when space allows |
| Slider row | Label, value and reset above a track filled from its origin. The reset icon is hidden at the default value |
| Shape and action buttons | Equal width, `--ink-wash` fill, `--ink` when pressed |
| Dialogs | `.dialog-header`, large radius and `--scrim`. Used by View, Shortcuts, Save and confirmations |

Never add or remove text inside an open tray while a slider moves. It changes the tray's height, which resizes the artwork on every step. Put such notes in a tooltip or float them above the tray, as `.canvas-control-note` does.

## Responsive behavior

| Window | Presentation |
| --- | --- |
| Wide | Dock with a single-row tray above it |
| Up to 1120 px wide | Trays wrap onto more rows |
| Up to 990 px wide | The plus and minus zoom buttons are left out; the percentage stays |
| Up to 768 px wide, or up to 500 px high | The open tray replaces the dock and is led by the tool's icon; photo tools also replace the dock at phone width |
| Up to 379 px wide | Per-slider reset icons are left out of the canvas trays; double-tap still resets |

## Scripts

- [`landing.js`](../src/js/landing.js): start page artwork and layout picker. Its `landingTiles()` also positions photos in the editor's layout thumbnails.
- [`studio.js`](../src/js/studio.js): photo thumbnails, colors picked from photos, and `LayoutGlide`, which plays layout changes as movement on a temporary canvas. It is skipped for Kaleidoscope, non-rectangular outlines and reduced motion.
- [`kaleidoscope-warp.js`](../src/js/kaleidoscope-warp.js): draws twirled and ringed Kaleidoscopes with WebGL2, straight from the source image. Without WebGL2 a slower JavaScript renderer gives the same picture. The mapping exists in both, so change them together.

## Assets

`src/assets` holds the Jost typeface (Latin subset, SIL Open Font License, included beside it) and six sample images rendered for this project. The script that rendered the images is not part of the repository. Nothing is loaded from other sites.
