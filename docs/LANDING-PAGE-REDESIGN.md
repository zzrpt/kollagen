# Landing page behavior

The landing page is the entry point to the current Kollageen app. It is implemented in `src/index.html`, `src/css/landing.css`, and `src/js/landing.js`.

## Entry flows

### Add images

Choose **Open images** or drop image files on the page. The app filters for image files, accepts up to 20, and opens an editor arrangement suited to the selected count.

### Start from a layout

Pick an image count from 2 to 9, then choose one of its layouts. The editor opens with empty sections. Select an empty section to choose an image for it; use the editor's **Open** action to add more.

### Open an editable project

Choose **Open images** and select one `.kollageen` file, or drop it on the page. A valid project restores its images, edits, layout, and canvas settings. Opening another project while a collage is active requires confirmation.

## Current page elements

- Brand and theme toggle.
- Collage/Kaleidoscope switch and one file action. Files can be dropped anywhere on the page.
- Animated sample artwork with a pause control.
- Preset layout picker filtered by image count.
- Privacy message.

The display typeface (Jost, SIL Open Font License) and the original sample images are bundled in `src/assets`, so the page makes no external requests.

The page does not offer separate “Start Fresh” or “Browse Files” buttons as described in early mockups. Exact visual styling, breakpoints, and animation details are defined in the current CSS; this document does not prescribe pixel measurements.
