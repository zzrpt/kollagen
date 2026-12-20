# UX and interaction model

This document describes the current user experience rather than an early concept mockup.

## Landing page

The landing page offers three paths:

1. Add or drop up to 20 images to create a collage.
2. Select a layout card to start with empty sections and add images to them.
3. Open an editable `.kollageen` project, either from the file picker or by dropping one project file.

Layout cards are grouped by image count (2–9). The editor can work with 1–20 imported images and can offer additional layouts based on the current count.

## Editor

The editor centers on a rendered collage canvas. Its header provides undo/redo, image addition, canvas resize, arrangement selection, project open/save, export, settings, shortcuts, and theme controls. A footer reports canvas dimensions, megapixels, and image count.

Selecting an image reveals contextual controls rather than a persistent image list. From there, users can crop, adjust, replace, remove, merge adjoining sections, or break a multi-piece section apart. Dragging an image onto another swaps their positions.

## Canvas editing

- Crop/reframe is direct manipulation within the image's section: drag to pan, scroll or pinch to zoom, and twist with two fingers to rotate.
- The adjustment pane offers zoom, rotation, flips, brightness, contrast, saturation, and opacity.
- Hovering near a separator reveals controls for reshaping sections. The 16 × 16 grid is optional, but remains the snapping guide when hidden.
- Arrangement changes keep the current images and their edits. Resetting to the default arrangement requires confirmation.

## Canvas settings and output

Settings include canvas size/orientation, custom dimensions, border, spacing, shared border/gap color, corner radius, and grid visibility. Image, canvas, and layout changes preview on the canvas as they are made.

The app downloads either an editable `.kollageen` project or a rendered PNG/JPEG. It does not automatically save projects or send images to a remote service.

## Keyboard and touch

Keyboard shortcuts are available through the `?` dialog. Keyboard users can select images, focus their edit control, operate crop/separator/resize controls, and use the standard undo, redo, save, open, and export shortcuts. Touch input supports tapping, crop gestures, and hold-to-swap.

See the [quick reference](./QUICK-REFERENCE.md) for commands and [interaction patterns](./INTERACTION-PATTERNS.md) for behavior details.
