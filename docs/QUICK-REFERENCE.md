# Kollageen quick reference

## Start

- Open `src/index.html`, or run `./start-dev-server.sh` and visit `http://localhost:8000`.
- **Add images** or drop image files to create a collage (up to 20 imported images).
- Choose a layout card to start with empty sections, then click a section to add an image.
- **Open collage** to load an editable `.kollageen` project.

## Edit

| Goal | How |
| --- | --- |
| Open image controls | Select an image, then activate its edit button |
| Reframe/crop | Choose **Crop** or double-click/double-tap; drag to pan, scroll/pinch to zoom, twist to rotate |
| Adjust image | Choose **Adjust & transform** for zoom, rotation, flips, color, and opacity |
| Replace/remove | Use the selected image's controls |
| Swap two images | Drag one image onto another; on touch, hold briefly before dragging |
| Change layout | **Apply arrangement**, then choose a layout for the current image count |
| Resize canvas | Choose **Resize**; drag a side/corner or type dimensions |
| Edit separators | Hover or tap a separator, then drag its center or junction handle |
| Toggle guide | Press `G` |

Merge combines neighboring sections with the selected image and discards those neighboring images. Break apart divides a multi-piece section and duplicates its image across the pieces.

## Canvas defaults and limits

- 1920 × 1080 px; black background.
- 15 px white outer border and 15 px image gap, linked by default.
- Custom canvas: up to 8192 px per side and 16,777,216 total pixels.
- Import: at most 20 images. Breaking apart sections can create more editable sections.
- Grid: 16 × 16, hidden by default and not exported.

## Save and export

- **Save**: choose Project / PNG / JPG, then Download. JPG is selected by default.
- `Ctrl`/`⌘` + `S`: download an editable `.kollageen` project directly.
- **Open** or `Ctrl`/`⌘` + `O`: open images or a project file.
- `Ctrl`/`⌘` + `E`: open Save with JPG selected. JPG always uses maximum quality and the border/gap background color; PNG retains transparency. Both use document dimensions.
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
| `Ctrl`/`⌘` + `O` | Open project |
| `Ctrl`/`⌘` + `E` | Export |
| `?` | Show shortcuts |
| `C` | Crop selected image |
| `G` | Toggle grid |
| `Delete` | Remove selected image |
| Arrow keys | Select images; pan in crop mode; adjust focused separator/resize handle |
| `Enter` | Focus selected image's edit button |
| `Esc` | Close controls or cancel an active crop/resize |

`Shift` increases arrow-key movement for crop, separator, and resize controls where supported.

See the [README](../README.md) for the full workflow and [implemented behavior](./REQUIREMENTS.md) for details.
