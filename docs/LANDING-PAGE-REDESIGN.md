# Landing page behavior

The landing page is the entry point to the current Kollageen app. It is implemented in `src/index.html` and `src/css/landing.css`.

## Entry flows

### Add images

Choose **Add images** or drop image files on the page. The app filters for image files, accepts up to 20, and opens an editor arrangement suited to the selected count.

### Start from a layout

Choose a layout card in the gallery, which is grouped by image count from 2 to 9. The editor opens with empty sections. Select an empty section to choose an image for it; use the editor's **Add images** action to add more.

### Open an editable project

Choose **Open collage** or drop one `.kollageen` file on the page. A valid project restores its images, edits, layout, and canvas settings. Opening another project while a collage is active requires confirmation.

## Current page elements

- Brand and theme toggle.
- Image/project drop area and file actions.
- Preset layout gallery.
- Privacy-oriented footer messaging.

The page does not offer separate “Start Fresh” or “Browse Files” buttons as described in early mockups. Exact visual styling, breakpoints, and animation details are defined in the current CSS; this document does not prescribe pixel measurements.
