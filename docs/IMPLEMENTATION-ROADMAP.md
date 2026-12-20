# Implementation status

This document is an as-built inventory, not a promise or schedule for future work. The app is a functional local collage editor. Current user-facing behavior is documented in the [README](../README.md) and [implemented behavior](./REQUIREMENTS.md).

## Implemented

- Local image import, drop-to-add, replace, removal, and image swapping.
- Landing-page layout choices and count-matched editor arrangements.
- Editable custom section geometry with merge, break-apart, and separator handles.
- Image crop/reframing, zoom, rotation, flipping, color adjustments, and opacity.
- Canvas presets, orientation, custom dimensions, border/gap controls, corner radius, and composition grid.
- Undo/redo history for up to 50 states.
- Editable `.kollageen` project file download/open.
- PNG and JPEG downloads, with adjustable JPEG quality.
- Responsive interface, theme toggle, and keyboard/touch interactions.

## Limits to keep in mind

- Imports are capped at 20 images. Breaking apart sections can create additional copies.
- Custom canvas size is capped at 8192 px per side and 16,777,216 pixels total; browser-specific limits can be lower.
- Projects are not automatically saved. Use **Save collage** to download an editable file.
- Local storage is used for theme preference and an optional browser-restore entry, not as the primary project-save workflow.
- There is no build pipeline or package manifest; `start-dev-server.sh` uses Python 3.

## Not implemented

Cloud storage/sync, collaboration, automatic project saving, filters, text or sticker overlays, video export, export scaling/DPI options, and a persistent image thumbnail sidebar are not part of the current app.

No separate future roadmap is asserted here. Add planned work only when it has been agreed and prioritized.
