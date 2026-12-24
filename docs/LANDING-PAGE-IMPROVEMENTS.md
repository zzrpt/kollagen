# Landing page: current behavior

The current landing page is implemented in `src/index.html`, `src/css/landing.css`, `src/js/landing.js`, and the landing-page handlers in `src/js/app.js`.

It includes:

- A local-privacy introduction and theme toggle.
- **Open images** for local images or one editable project file; dropping files anywhere on the page does the same.
- Sample artwork that animates through the real layout presets, or as a kaleidoscope.
- A layout picker generated from the count-based presets, showing one image count at a time.
- Responsive styling and keyboard-operable controls.

Earlier notes in this file described a different landing-page layout and fixed styling measurements. They are superseded by the implementation above; the [design system reference](./DESIGN-SYSTEM-REFERENCE.md) describes the visual language, and the CSS files are authoritative for exact appearance and responsive breakpoints.

See [Landing page behavior](./LANDING-PAGE-REDESIGN.md) for the entry flows and [Quick reference](./QUICK-REFERENCE.md) for how to start a collage.
