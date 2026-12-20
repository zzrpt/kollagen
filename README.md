# Kollageen

Kollageen is a local, browser-based image collage editor. It uses HTML, CSS, JavaScript, and the Canvas 2D API; there is no account, upload service, package installation, or build step.

## Run it

Either open [`src/index.html`](./src/index.html) in a modern browser, or start the included local server from the repository root:

```bash
./start-dev-server.sh
```

Then open [http://localhost:8000](http://localhost:8000). The server script uses Python 3 and serves the `src/` directory.

## Create and edit a collage

On the landing page:

- Choose **Add images** or drop image files to make a collage. Imports accept up to 20 images.
- Choose a layout card to open an empty collage, then select an empty section to add an image.
- Choose **Open collage** or drop one `.kollageen` file to continue an editable project.

In the editor, select an image to open its controls:

- **Crop** reframes the image inside its section. Drag to pan, scroll or pinch to zoom, and use a two-finger twist to rotate. **Done** keeps the changes; **Cancel** or **Esc** discards them.
- **Adjust and transform** provides zoom, rotation, horizontal/vertical flip, brightness, contrast, saturation, and opacity controls. Transform and color adjustments have separate reset buttons.
- **Replace** changes the selected image; **Remove** deletes it.
- **Merge** combines the selected section with adjoining sections in a chosen direction and removes the neighboring images. **Break apart** divides a multi-part section and duplicates its image into the resulting sections.

On mobile, image actions appear below the collage; swipe the action row to see more.

Drag one image onto another to swap their positions without changing their edits. Hover over or tap a separator to reveal handles; drag a handle to reshape sections. The optional 16 × 16 grid is a visual guide and is never exported. Separator movement is constrained so sections stay valid and do not overlap.

Use the editor's undo and redo buttons to navigate edit history. On touch screens, tap the canvas with two fingers to undo when not actively editing.

Use **Apply arrangement** to choose a preset for the current number of images. Applying a preset retains the images and their edits. **Reset to grid** restores the default arrangement after confirmation.

## Canvas and export

**Settings** controls canvas dimensions, orientation, outer border, image gap, their shared color, corner radius, and the optional grid. Border and gap widths start linked at 15 px; unlink them to adjust independently.

On mobile, settings, resize, arrangements, image adjustments, and export open full screen. Resize includes a live canvas preview with draggable handles, adjustments show a live preview, and choosing an arrangement returns to the canvas.

Canvas presets include 1920 × 1080, 1280 × 720, A4 and A3 at 300 dpi pixel dimensions, 1080 × 1080, and 1080 × 1920. Custom dimensions are limited to 8192 px per side and 16,777,216 pixels total; a browser may impose a lower canvas limit.

**Export** downloads the collage at its canvas dimensions as PNG or JPEG. JPEG quality is adjustable from 70% to 100% (default 92%). The 16 × 16 grid, editing controls, and separator guides are not part of the export.

**Save collage** downloads an editable `.kollageen` project containing the images, layout, settings, and edits. These files can be large because image data is included. Use **Open collage** to reopen one. Opening a project or returning home can replace or discard current work, and the app asks for confirmation where needed.

Projects are not automatically saved. Theme preference is stored in browser local storage when available; opening the app directly as a local file may prevent that storage from working. A browser-restore option is shown only when a previously stored project is present.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl`/`⌘` + `Z` | Undo |
| `Ctrl`/`⌘` + `Shift` + `Z`, or `Ctrl` + `Y` | Redo |
| `Ctrl`/`⌘` + `S` | Save an editable collage |
| `Ctrl`/`⌘` + `O` | Open an editable collage |
| `Ctrl`/`⌘` + `E` | Open export options |
| `?` | Show the shortcuts dialog |
| `C` | Crop the selected image |
| `G` | Toggle the composition grid |
| `Delete` | Remove the selected image |
| Arrow keys | Navigate/select images; in crop mode, pan; on a focused separator or resize handle, adjust it |
| `Enter` | Focus the selected image's edit control |
| `Esc` | Close controls or cancel the active crop/resize operation |

Use `Shift` with arrow keys for larger crop, separator, or resize adjustments where supported.

## Project structure

```text
.
├── README.md
├── docs/                 Current behavior, interaction, and design references
├── start-dev-server.sh   Optional Python development server
└── src/
    ├── index.html
    ├── css/
    └── js/
```

## Documentation

- [Requirements and implemented behavior](./docs/REQUIREMENTS.md)
- [Quick reference](./docs/QUICK-REFERENCE.md)
- [UX and interaction model](./docs/UX-CONCEPT-MODERN.md)
- [Interaction details](./docs/INTERACTION-PATTERNS.md)
- [Design tokens](./docs/DESIGN-TOKENS.md)
- [Design system reference](./docs/DESIGN-SYSTEM-REFERENCE.md)
- [Implementation status](./docs/IMPLEMENTATION-ROADMAP.md)
- [Landing page behavior](./docs/LANDING-PAGE-REDESIGN.md)
- [Landing page notes](./docs/LANDING-PAGE-IMPROVEMENTS.md)
- [Historical Phase 1 note](./docs/PHASE-1-COMPLETE.md)
