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

- Choose **Open**, drop, or paste image files to make a collage. Imports accept up to 20 images.
- Choose a layout card to open an empty collage, then select an empty section to add an image.
- The same **Open** picker, drop, or paste accepts one `.kollageen` file to continue an editable project.

In the editor, opening images offers **Add to current collage** (keep existing images and edits) or **Create new collage** (only the selected images, default canvas settings and fresh undo history). The same choice applies to drop and Paste. Creating a new collage replaces current work and its local recovery copy; download a project first to keep the old one. Adding is disabled if the combined count exceeds 20, but creating a new collage remains available for batches of up to 20 images. Projects retain **Open project** replacement confirmation. Invalid batches are rejected together and images decode before any document replacement, so cancellation or an unreadable batch keeps current work and recovery unchanged. Replace and empty-section imports still target their original section.

Native Paste accepts actual files supplied by the browser and leaves text-field paste alone. There is no separate Paste button on the landing page or in the editor menu. Clipboard file support varies by browser/OS, especially for `.kollageen` and local-file pages; Open and drop remain available without clipboard permission or a server.

In the editor, select an image to open its controls:

- **Crop** reframes the image inside its section. Drag to pan, scroll or pinch to zoom, and use a two-finger twist to rotate. **Done** keeps the changes; **Cancel** or **Esc** discards them.
- **Adjust and transform** has two tabs: **Transform** for zoom, rotation and flips, and **Color** for brightness, contrast, saturation, opacity and Applied to all images. The reset icon beside Close resets only the active tab; its tooltip identifies the scope, including all images when enabled for Color. Individual slider resets remain available. The last selected tab is retained during the session, including when selecting another image. Changes apply immediately; switching tabs, closing the pane, clicking outside, or pressing **Esc** retains completed edits.
- **Replace** changes the selected image; **Remove** deletes it.
- **Merge** combines the selected section with adjoining sections in a chosen direction and removes the neighboring images. **Break apart** divides a multi-part section and duplicates its image into the resulting sections.

On mobile, image actions appear below the collage; swipe the action row to see more.

Drag one image onto another to swap their positions without changing their edits. Hover over or tap a separator to reveal handles; drag a handle to reshape sections. The optional 16 × 16 grid is a visual guide and is never exported. Separator movement is constrained so sections stay valid and do not overlap.

Use the editor's undo and redo buttons to navigate edit history. In Collage mode on touch screens, tap the canvas with two fingers to undo when not actively editing.

Every slider has a **Reset** button. Double-click or double-tap its track or
read-only value to restore its default. Drags, held arrow keys, and resets each make one Undo step;
linked border/gap changes and the four-color Reset are grouped. Escape cancels an
in-progress slider edit without closing its panel. Crop still requires Done/Cancel.
Download options do not enter collage history.

Use **Apply arrangement** to choose a preset. **Random** and **Reset to grid** sit side by side at the top; mobile previews form a swipeable strip, with a checkmark identifying the current preset and no repeated image-count labels. **Generate again** tries another random layout, occasionally tilting a limited number of internal dividers by 10-15 degrees while keeping the outer boundary fixed. Image order, edits and Canvas settings stay unchanged; each generation is one Undo step, and projects/local recovery retain the exact layout. Random generation also supports more than 20 images after break apart, up to the editor's 400-section geometry limit. It rejects cramped results under the current shape, border, gaps and rounded corners with a clear message; the previous layout remains intact. **Reset to grid** restores the default arrangement after confirmation.

## Create a Kaleidoscope

Choose **Kaleidoscope** at entry, then Open, drop or paste one image. A new pattern
starts on a 1200 × 1200 canvas with eight mirrored segments, a 15 px border, and
zero wedge gap/corners. Existing projects keep their saved dimensions.

**Pattern** offers a 2–32 segment slider, alternate mirroring and pattern rotation.
With an odd segment count, one join cannot mirror its neighbor; an even count
mirrors every join. **Flip source** independently flips the source horizontally
and/or vertically in every wedge; the buttons show which flips are active.
**Source** has a draggable framing
preview, source zoom (25%-400%)/rotation, **Reset framing**, and **Replace source**. Arrow
keys move the focused framing preview; Shift makes larger adjustments. Reflected
source wrapping prevents empty sampling
areas when reframing. Source replacement asks for confirmation, retains the
pattern, framing, colors and Canvas settings, and can be undone.
**Reset framing** resets source pan, zoom and rotation, leaving the Pattern flips
and alternate-mirroring choice unchanged.
Projects saved with source zoom below 25% open at 25%, with a notification.

Frame the source directly on the artwork: drag to move, scroll or pinch to zoom,
twist to rotate, or use arrow keys to move. All wedges update live, with no crop
toolbar. Each gesture follows its starting wedge, including mirrored wedges and
source flips, and creates one Undo step. A brief first-use tip explains the
gestures. Use the canvas zoom rail or start a gesture outside the artwork to
navigate the view instead.

Pattern and source rotation gently snap near multiples of 15° when dragging.
Use the adjacent editable angle field or the slider's arrow keys for any whole
degree from −180° to 180°. Press Enter or leave the field to apply an exact value.

Compact screens separate **Symmetry / Source / Color** into 44 px tabs; desktop
shows all three groups together. The live artwork remains visible. **Color** adjusts the single
source without irrelevant collage transforms or an all-images switch. **Canvas**
retains size, outer shape, border, shared gap color, wedge gap and wedge corners.
Large gap/corner requests are visually limited to keep wedges meaningful, without
changing the requested values.

Pattern edits use the same resets, Undo/Redo, local recovery and Save workflow.
Editable projects store one original source and nondestructive pattern parameters;
PNG/JPEG use the resolution chosen in Save. Return home deliberately to start a
different mode; opening a project restores its own mode.

## Canvas and export

**Canvas** adapts to available space. Desktop shows Size, Border, Gap, and Shape together in a grouped inspector, without tab switching. Compact screens show an always-visible tool strip and only the selected tool's controls. Size provides Width/Height, an inline aspect lock, Preset, and **Swap width and height**, using consistent field heights, labels, and typography. Compact layouts show resize handles only in Size; desktop keeps them available alongside the grouped controls. Border owns the shared border/gap color. Valid changes apply immediately; Close, outside dismissal, and Escape retain them. Invalid dimensions leave the last valid preview intact. Cancelling a handle drag restores only that drag's starting size. Border and gap widths start linked at 15 px; unlink them in Gap to adjust independently.

**Shape** contains only the outer silhouette slider and independent **Image corners**. The silhouette changes from a sharp rectangle (0%) to a true ellipse (100%), without moving or changing the images. For a circle, choose the Square preset under Size and set Shape to 100%. The border follows the silhouette inside the canvas; tiny canvases show an effective-width limit without discarding the requested width. Transparent corners display a checkerboard. Hidden divider portions appear there as dashed editor-only guides: hover or tap them to reveal the normal handles. With the canvas focused, Tab opens those handles; Page Up/Down on a handle selects another hidden divider. These guides never appear in downloads or change saved geometry.

On compact portrait screens, Canvas uses a content-sized bottom dock above the status bar; compact landscape uses a tabbed side pane. Desktop exposes all settings in a side inspector. Scrolling remains available when viewport height is constrained, including software keyboards. Sliders share compact value badges and visibly bordered Reset buttons, and switch rows have padded labels. Other editing panes retain independent scrolling and 44 px slider interaction areas. The collage stays visible in the workspace. Undo/Redo and **View** remain in the header. Choosing an arrangement returns to the canvas on compact screens.

The editor logo returns to the main page, asking for confirmation when images are present. Cancelling leaves your work intact. Open uses a plain folder icon; the header View action uses an eye icon without a text label.

**View** provides Zoom/Fit controls, a labelled **Show grid** switch, and an icon-only sun/moon appearance switch. These are browser-local preferences, not collage edits: they do not enter Undo history or saved projects. Landing has the same appearance switch. Light is the default; a previously saved System preference is resolved once and saved as Light or Dark. View can be opened and dismissed without finishing an active Crop or Resize operation.

The workspace has a zoom rail beside the preview; on portrait phones and short landscape screens it sits horizontally at the bottom right. Tap or click its percentage to **Fit**; there is no separate Fit button. View uses the same percentage action. Zoom the canvas from 25%-800% relative to Fit, without scaling the controls or changing exported dimensions. In the default **Edit mode** (pencil), drag the background, Space-drag, or middle-button drag to pan. In Collage, scroll or pinch changes the view unless Crop is active and starts inside the collage. In Kaleidoscope, scroll or pinch starting on the artwork frames the source.

Notifications appear below the toolbar, away from the zoom rail. Dismiss them with their close button; they also disappear automatically, with the timer paused while hovered or focused. Additional notifications wait until space is available.

Switch the rail to **View mode** (magnifier) to drag, pinch, or scroll anywhere on the artwork to navigate the canvas without changing images, crop, or separators. Use arrow keys on the focused canvas or switch to pan, and plus/minus on the canvas to zoom. Switch back to Edit to resume editing; an open Crop remains intact. The mode works in either workspace and does not change the project or history.

In Edit mode, drag three fingers up or down on the artwork to increase or decrease border and gap together, or the segment count in Kaleidoscope. The gesture is one undo step and is unavailable during Crop. Some devices reserve three-finger gestures for the operating system.

The rail's **Immersive mode** expands the artwork to fill the workspace without stretching it, hiding the header and status bar. Some artwork may extend beyond the screen; use View mode to navigate, or Fit to see the whole canvas. Contextual editing controls remain available when needed. The app requests browser fullscreen where supported; if it is unavailable, immersive view still works. Exit with the rail button or Escape. Your previous zoom is restored, and neither mode affects the project, history, or export.

New collages and Kaleidoscopes default to a 1200 × 1200 editing canvas. Shape presets offer Square, Mobile and A4, with portrait and landscape options where applicable; swap width and height to change orientation. Presets use modest editing dimensions for responsiveness. Older projects retain their saved sizes, while large canvases are drawn at a reduced interactive resolution. Custom editing dimensions are limited to 8192 px per side and 16,777,216 pixels total; a browser may impose a lower canvas limit.

**Save** offers Project / PNG / JPG format buttons, with JPG selected by default, an image preview, and one explicit Download button. For images, choose Screen (1920 px longest edge), Large screen (3840 px), Print (4960 px), or Editing size; the exact output dimensions are shown. The aspect ratio is retained and the artwork is rendered again from the original sources, not enlarged from the editing preview. The quality of the originals limits available detail; set the physical print size in your printing application. Very large outputs may exceed your browser's canvas limits. Resolution choices do not change the editable project or history. Projects retain sources, layout and edits; images cannot restore editable structure. PNG preserves transparency. JPG always uses maximum quality and the current border/gap color behind transparent pixels, without extra quality or background controls. The filename field shows the complete suggested name, including local date/time, milliseconds and extension, for example `kollageen-collage_2026-12-23_21-17-33-351.jpg`. You can edit it; changing formats updates the extension visibly, and downloading uses exactly the displayed name without hidden additions. Grid, editing controls and separator guides never enter downloads, regardless of workspace zoom. A download-started message is not proof the browser saved the file.

Editable files can be large because original image data is included. Use **Open** to reopen one. Opening another project or returning home requires confirmation where needed. Home clears the editor and undo history, but keeps the last complete local recovery copy.

The crossed **Transparent** option next to Canvas's border/gap color leaves those areas transparent in PNG, including mesh arrangements and Kaleidoscopes. JPG replaces transparency with white. This setting is undoable and retained in projects and automatic recovery.

**Adjust → Color** includes **Applied to all images**. Turning it on copies the selected image's brightness, contrast, saturation and opacity to every image; one Undo restores their previous individual values. Subsequent color edits and resets affect all images, and added/replaced images inherit those values. Transforms, crops, layout and image order are unaffected. Turning it off keeps the applied colors and returns to independent editing. The scope and values persist in projects and local recovery.

New projects use version 2 with explicit Collage or Kaleidoscope mode, outer shape and color scope. Kaleidoscope projects require one source and complete valid pattern parameters; older kaleidoscope-named collage layouts remain ordinary Collage layouts. Older version 2 files without scope and version 1 projects default to independent colors without changing per-image edits; version 1 retains rectangular artwork. Unsupported versions/modes, invalid pattern parameters and malformed/inconsistent global colors are rejected before replacing current work.

Completed edits are automatically preserved in one browser-local recovery slot and resumed on refresh/later return, fitted with empty undo history. Unfinished Crop/drag previews are excluded. Original image sources are stored without re-encoding and reused across checkpoints. This uses native IndexedDB, including direct-file use where the browser permits it; no server or storage library is required.

Expand **View > Automatic recovery** for an explanation, the last complete checkpoint, retry, or confirmed **Forget local copy**. This browser-local copy helps resume work; it is not a downloaded backup. Forget leaves current work, downloads and preferences untouched; preservation resumes only after your next completed edit. A competing tab cannot silently replace the copy: **Take over** requires confirmation. Web Locks coordinate live writers where supported; the conservative IndexedDB ownership fallback can require takeover after an interrupted session.

Local recovery belongs to this browser/profile and app location, not an account or the whole device. Private browsing, clearing browser data, storage eviction/restrictions, or moving the app can remove access. Writes are coalesced for 200 ms after completed edits; closing/crashing before a transaction commits can lose pending changes. A navigation warning is requested while changes are pending, but browsers may suppress it. Storage failures keep the previous complete copy and show recovery actions; editing and downloads remain available. Download `.kollageen` projects for portable backups: automatic recovery never downloads files or writes back to an opened file.

Grid and Appearance remain independent small browser-local preferences. Unsupported storage is reported explicitly. A legacy browser project is validated and migrated only when no new recovery record exists; its old copy is removed only after the new checkpoint commits.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl`/`⌘` + `Z` | Undo |
| `Ctrl`/`⌘` + `Shift` + `Z`, or `Ctrl` + `Y` | Redo |
| `Ctrl`/`⌘` + `S` | Download the editable project directly |
| `Ctrl`/`⌘` + `O` | Open images or a project |
| `Ctrl`/`⌘` + `E` | Open Save with JPG selected |
| `?` | Show the shortcuts dialog |
| `C` | Crop the selected image |
| `G` | Toggle the composition grid |
| `I` | Toggle immersive mode |
| `V` | Switch between Edit and View mode |
| `Delete` | Remove the selected image |
| Arrow keys | Navigate/select images; in crop mode, pan; on a focused separator or resize handle, adjust it |
| `Enter` | Focus the selected image's edit control |
| `Esc` | Close controls or cancel the active crop/resize operation |

Use `Shift` with arrow keys for larger crop, separator, or resize adjustments where supported.
Shortcut-help buttons are desktop-only; keyboard editing remains available with an attached keyboard.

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

- [Current baseline and planned requirements](./docs/REQUIREMENTS.md)
- [Quick reference](./docs/QUICK-REFERENCE.md)
- [UX and interaction model](./docs/UX-CONCEPT-MODERN.md)
- [Interaction details](./docs/INTERACTION-PATTERNS.md)
- [Design tokens](./docs/DESIGN-TOKENS.md)
- [Design system reference](./docs/DESIGN-SYSTEM-REFERENCE.md)
- [Implementation status and ordered roadmap](./docs/IMPLEMENTATION-ROADMAP.md)
- [Landing page behavior](./docs/LANDING-PAGE-REDESIGN.md)
- [Landing page notes](./docs/LANDING-PAGE-IMPROVEMENTS.md)
- [Historical Phase 1 note](./docs/PHASE-1-COMPLETE.md)
