# Kollageen quick reference

## Start

- Open `src/index.html`, or run `./start-dev-server.sh` and visit `http://localhost:8000`.
- **Open images**, or drop files anywhere on the page, to create a collage (up to 20 imported images).
- Choose **Kaleidoscope** first to make a pattern from one image.
- Under **Or start with a layout**, pick an image count and a layout to start with empty sections, then click a section to add an image.
- The same button and drop area accept one editable `.kollageen` project.

## Edit

| Goal | How |
| --- | --- |
| Show a photo's tools | Click or tap the photo |
| Reframe/crop | **Crop**, or double-click/double-tap; drag to pan, scroll/pinch to zoom, twist to rotate |
| Adjust a photo | **Adjust**, then **Transform** or **Color** |
| Replace/remove | **Replace** or **Remove** |
| Merge or break apart | **More**, when available for that section |
| Swap two photos | Drag one onto another; on touch, hold briefly before dragging |
| Change layout | **Layout** in the dock; **Shuffle** generates a new one, **Reset** restores the default |
| Border and gaps | **Spacing**; **Link** keeps them equal |
| Outer shape and corners | **Shape** |
| Border and gap color | **Spacing**: neutrals, colors from your photos, custom or transparent |
| Canvas size | **Size**: pick a shape, type dimensions or drag the handles on the artwork |
| Edit separators | Hover or tap a separator, then drag its center or junction handle |
| Reset one slider | Its reset icon, or double-click/double-tap the slider |
| Light/dark, grid, recovery | **View** |

On phones, an open tool takes the dock's place. Tap its icon to return to the dock.

Merge combines neighboring sections with the selected image and discards those neighboring images. Break apart divides a multi-piece section and duplicates its image across the pieces.

## Canvas defaults and limits

- 1200 × 1200 px.
- 15 px white outer border and 15 px image gap, linked by default.
- Custom canvas: up to 8192 px per side and 16,777,216 total pixels.
- Import: at most 20 images. Breaking apart sections can create more editable sections.
- Grid: 16 × 16, hidden by default and not exported.

## Save and export

- **Save**: choose Project / PNG / JPG, then Download. JPG is selected by default.
- `Ctrl`/`⌘` + `S`: download an editable `.kollageen` project directly.
- **Add** in the editor or `Ctrl`/`⌘` + `O`: open images or a project file.
- `Ctrl`/`⌘` + `E`: open Save with JPG selected. JPG always uses maximum quality and the border/gap background color; PNG retains transparency. Choose the image resolution and filename under **Options**.
- The filename field shows the complete suggested download name, including date/time, milliseconds and extension. You can edit it; downloads use exactly the displayed name.
- The crossed **Transparent** border/gap option retains transparency in PNG; JPG replaces it with white.
- Project files include source image data and may be large. Browser-local recovery is automatic, not a downloaded backup; manage it under **View > Automatic recovery**.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl`/`⌘` + `Z` | Undo |
| `Ctrl`/`⌘` + `Shift` + `Z` | Redo |
| `Ctrl` + `Y` | Redo |
| `Ctrl`/`⌘` + `S` | Save project |
| `Ctrl`/`⌘` + `O` | Open images or a project |
| `Ctrl`/`⌘` + `E` | Open Save with JPG selected |
| `?` | Show shortcuts |
| `C` | Crop selected image |
| `G` | Toggle grid |
| `V` | Switch between Edit and View mode |
| `I` | Toggle immersive mode |
| `+` / `-` | Zoom, with the canvas focused |
| `Space` + drag | Pan |
| `Delete` | Remove selected image |
| Arrow keys | Select images; pan in crop mode; adjust focused separator/resize handle |
| `Enter` | Focus the selected photo's tools |
| `Esc` | Close controls or cancel an active crop/resize |

**View → Help → Shortcuts & gestures** shows this list in the app, with touch gestures. The Quick guide tab links to tools along the typical editing journey.

`Shift` increases arrow-key movement for crop, separator, and resize controls where supported.

See the [README](../README.md) for the full workflow and [implemented behavior](./REQUIREMENTS.md) for details.
