# Kollageen: implemented behavior

This document describes the application as it currently works. It replaces the original proposed feature specification; the running source under `src/` is authoritative if details change.

## Application

- A browser-based, client-side image collage editor implemented with HTML, CSS, vanilla JavaScript, and the Canvas 2D API.
- No account, remote image upload, backend service, package manager, or build step is required.
- Run by opening `src/index.html` or serving the `src/` directory. `start-dev-server.sh` starts Python's built-in HTTP server on port 8000.

## Import and image management

- Import images from the landing page, by dropping files onto the landing page, from the editor's **Add images** action, or into the editor by drag and drop.
- Imports are limited to 20 images. Non-image files are ignored when adding images in the editor. Adding images to an existing collage requires confirmation.
- Replace, remove, and swap images. A swap preserves each image's adjustments.
- Click an empty section in a layout to choose an image for that section.
- Removing an image usually rearranges the remaining sections. If the current arrangement cannot be preserved, the editor asks before resetting it.
- Break apart a section that contains multiple pieces; this creates a separately editable copy of the image in each piece. This can increase the section/image count beyond the import limit.

## Layouts and separators

- The landing page displays layout presets grouped by image count from 2 through 9. The editor offers arrangements matching the current image count.
- Layouts can also be formed and customized by moving separator handles. Junctions can move or slide along the canvas edge, snap to the 16 × 16 guide, and are constrained to keep sections valid.
- **Merge** joins the selected section with adjoining sections in the chosen direction, removing the images in those neighboring sections.
- **Reset to grid** restores the default arrangement for the current images after confirmation.
- A custom arrangement is retained when adding or removing images when the geometry permits; otherwise, the app may adjust or request confirmation before resetting.

## Per-image editing

- Crop/reframe within the image section using pointer or touch gestures: drag to pan, scroll or pinch to zoom, and twist with two fingers to rotate.
- Keyboard arrows pan while crop mode is active; `Shift` uses larger steps.
- Zoom range: 50%–400%. Rotation can be adjusted with a slider or 90° buttons. Horizontal and vertical flips are available.
- Brightness, contrast, and saturation range from −100 to +100. Opacity ranges from 0% to 100%.
- Changes preview on the canvas. Crop supports **Done** to commit or **Cancel**/`Esc` to restore the previous crop.
- Transform and color controls have separate reset actions.

## Canvas settings

- Presets: 1920 × 1080, 1280 × 720, A4 (2480 × 3508), A3 (3508 × 4961), 1080 × 1080, and 1080 × 1920 pixels.
- Choose portrait or landscape orientation where applicable, or enter custom dimensions.
- Custom dimensions must be whole numbers, at least 1 px, no more than 8192 px on either side, and no more than 16,777,216 pixels total. Browser canvas limits can be lower.
- Outer border and image gap default to 15 px and are linked. The controls range from 0 to 100 px. Unlink them to adjust separately.
- Border/gap color is shared. Corner radius ranges from 0 to 1000 px.
- The optional 16 × 16 composition grid is an editing guide and is not included in exported images.

## Project files, history, and preferences

- **Save collage** downloads a versioned `.kollageen` JSON project with embedded image data, layout, canvas settings, and image edits.
- **Open collage** reads that project format locally. Invalid projects or unreadable images are reported, and replacing an existing collage requires confirmation.
- There is no automatic project save. A legacy browser-save restore action is available only if a saved project is present in local storage.
- Undo and redo retain up to 50 previous collage states for the current editing session.
- Theme preference (system, light, or dark selection) is stored in local storage when the browser permits it. The system theme is used by default.

## Export

- Export as PNG or JPEG at the current canvas dimensions.
- JPEG quality is adjustable from 70% to 100%, with 92% as the initial value.
- The grid, crop frame, selection controls, separator handles, and guides are not exported.
- Export is a browser download; no server is involved.

## Input and accessibility

- The interface supports keyboard shortcuts, keyboard image selection, accessible labels, focus handling for dialogs/panels, and pointer/touch controls for editing.
- `?` opens the shortcut reference. `Esc` closes or cancels the active interaction where applicable.
- This document makes no formal WCAG conformance claim or browser-version guarantee. Canvas size and image decoding capabilities depend on the browser and device.

## Not currently provided

The app does not currently provide cloud sync or collaboration, automatic project saving, filters, text or sticker overlays, video export, selectable export scaling/DPI, or a persistent image-thumbnail sidebar.
