# Kollageen

Kollageen is a local, browser-based image collage editor. It uses HTML, CSS, JavaScript, and the Canvas 2D API; there is no account, upload service, package installation, or build step needed to run it locally. GitHub Pages deployment versions assets automatically.

## Run it

Either open [`src/index.html`](./src/index.html) in a modern browser, or start the included local server from the repository root:

```bash
./start-dev-server.sh
```

Then open [http://localhost:8000](http://localhost:8000). The server script uses Python 3 and serves the `src/` directory.

## Create and edit a collage

On the landing page:

- Choose **Open images**, drop, or paste image files to make a collage. Imports accept up to 20 images.
- Under **Or start with a layout**, pick an image count (2–9), then choose a layout to open an empty collage, then select an empty section to add an image.
- Choose the **camera icon** beside Collage and Kaleidoscope to start live with your camera, without opening an image first. Camera permission and HTTPS or localhost are required. Stopping before taking a photo returns to the start page without preserving the neutral temporary source; no camera frame is saved automatically.
- The same picker, drop, or paste accepts one `.kollageen` file to continue an editable project.
- Safari-renamed `.kollageen.json` / `.kollagen.json` files and other `.json` downloads can also be opened; their contents must still be a valid Kollageen project.

In the editor, opening images offers **Add to current collage** (keep existing images and edits) or **Create new collage** (only the selected images, default canvas settings and fresh undo history). The same choice applies to drop and Paste. Creating a new collage replaces current work and its local recovery copy; download a project first to keep the old one. Adding is disabled if the combined count exceeds 20, but creating a new collage remains available for batches of up to 20 images. Projects retain **Open project** replacement confirmation. Invalid batches are rejected together and images decode before any document replacement, so cancellation or an unreadable batch keeps current work and recovery unchanged. Replace and empty-section imports still target their original section.

Image and project imports show a themed loading indicator with image counts and preparation stages. Editing pauses during loading to keep current work safe; the indicator respects reduced-motion preferences. Images decode in small concurrent batches, and undo snapshots share immutable source strings rather than repeatedly serializing the originals. Original image resolution is retained for projects and exports.

Loading dims and blocks the underlying app, including keyboard shortcuts, paste and file drops. Reloading shows the same indicator while checking, restoring and rendering a preserved collage. Use Cancel restoration (or Escape) to return to the app without deleting saved recovery data; reload to try restoration again. Shared image originals are read and decoded once, even when many sections reuse them. No saved work and recovery errors both clear the indicator; unreadable stored data is kept and reported explicitly.

Stalled storage opens and transactions fail after 15 seconds, individual project reads and image loads after 30 seconds, and startup restoration after 60 seconds. Failures unblock the app and retain the previous complete recovery copy. **View → Automatic recovery → Retry** retries restoration; cancellation settles startup immediately even if Safari never finishes its storage request. Late results cannot replace work after cancellation or timeout.

The image confirmation appears before any file reading or decoding, for both Drop and the file picker. Each choice shows whether it keeps or replaces the current work; replacing a Kaleidoscope source keeps its pattern. The dialog is visible on its first frame, with a brief movement rather than a slow fade-in, and scrolls on small screens.

Native Paste accepts actual files supplied by the browser and leaves text-field paste alone. There is no separate Paste button on the landing page or in the editor menu. Clipboard file support varies by browser/OS, especially for `.kollageen` and local-file pages; the file picker and drop remain available without clipboard permission or a server.

The editor keeps the artwork in the middle. The top bar's **Add** icon offers Open, Switch mode, and, in Kaleidoscope, Live camera. The dock's **Compose** tool groups **Arrange**, **Filter**, and **Color**; the remaining dock tools are **Size**, **Shape**, **Layout**, and **Spacing**. One tool opens at a time; choose it again to close it. The artwork eases up to make room.

**Add → Switch mode** converts the current artwork after confirmation. Collage to Kaleidoscope uses the first image, resets its framing, and removes the other images from the current artwork. Kaleidoscope to Collage repeats the original source once per segment in a full grid with balanced rows, preserving each segment's rotation and mirroring as editable image transforms. Photos fill their cells without permanently cropping the originals. Twirl, shift, shrink, rings and source wrapping are reset; zoom and pan transfer as closely as filled-cell framing allows. Color, Filter and canvas settings stay editable. The conversion is one Undo step; Undo restores the original artwork and images. Collages at or above the 20-image import limit cannot accept additional images until their count is reduced.

Click or tap a photo to show its tools beside it:

- **Crop** reframes the image inside its section. Drag to pan, scroll or pinch to zoom, and use a two-finger twist to rotate. **Done** keeps the changes; **Cancel** or **Esc** discards them.
- **Adjust and transform** controls zoom, rotation and flips for the selected image. **Compose → Color** adjusts brightness, contrast, saturation, hue, sharpness and opacity for all images, and **Compose → Filter** applies an artistic look to all images. These settings also apply to images added later. Each tab's reset icon restores its defaults; individual slider resets remain available. Existing projects with differing per-image colors or filters normalize the differing settings to defaults when opened.
- **Replace** changes the selected image; **Remove** deletes it.
- **More → Add next to / Add above** splits the selected section equally and opens an image picker for the new right-hand or upper section. Cancelling leaves an empty section you can fill later. The split and image import are separate undo steps, and the 20-image import limit applies.
- **More → Merge** combines the selected section with adjoining sections in a chosen direction and removes the neighboring images. **Break apart** divides a multi-part section and duplicates its image into the resulting sections.

On phones, the photo tools take the dock's place while a photo is selected.

Drag one image onto another to swap their positions without changing their edits. Hover over or tap a separator to reveal handles; drag a handle to reshape sections. Corners and separators snap to the 16 × 16 grid or exact thirds, not arbitrary existing vertices. Separator movement snaps from its endpoints rather than its midpoint, aligning all moving endpoints where the geometry permits. The optional grid also shows thirds and is never exported. Arrow keys retain fine positioning. Movement is constrained so sections stay valid and do not overlap; junctions can slide along a limit, and connected or small sections can limit exact alignment.

Built-in templates use these same guides, symmetric proportions and deliberate diagonals. Equal thirds are preserved; other proportions use nearby grid positions. Existing custom or mesh project geometry and the necessary off-grid subdivisions created when adding images are not automatically rounded.

Use the editor's undo and redo buttons to navigate edit history. In Collage mode on touch screens, tap the canvas with two fingers to undo when not actively editing.

A reset icon appears beside a slider once its value changes. Double-click or double-tap its track or
read-only value to restore its default. Drags, held arrow keys, and resets each make one Undo step;
linked border/gap changes and the color Reset are grouped. Escape cancels an
in-progress slider edit without closing its panel. Crop still requires Done/Cancel.
Download options do not enter collage history.

Use **Layout** to choose a preset, shown with your own photos; it opens automatically after you start a collage from several images. The same templates as on the start page are offered for 2–9 images, and sections still waiting for a photo appear as blank placeholders. An outline marks the current preset. Photos glide to their new places on layout changes, swaps, undo and redo, unless reduced motion is requested. **Compose → Arrange → Shuffle** mixes exact-count starbursts, one large hero image with a grid in the remaining space, and aligned random layouts with occasional 10-15 degree dividers. All keep the outer boundary fixed; cramped styles fall back to usable aligned layouts. Image order and edits stay unchanged. Choose **Layout**, **Style**, or both: Style randomizes spacing, outline and corner rounding, keeping border and gap identical and linked. Each generation is one Undo step, and projects/local recovery retain the exact result. Random generation also supports more than 20 images after break apart, up to the editor's 400-section geometry limit. It rejects cramped layouts with a clear message; the previous layout and settings remain intact. Layout's **Reset** restores the default grid after confirmation; Compose's **Reset** restores the default layout and shuffleable style settings.

Click or tap blank space outside the Layout menu to close it while keeping your chosen arrangement.

## Create a Kaleidoscope

Choose **Kaleidoscope** at entry, then Open, drop or paste one image. A new pattern
starts on a 1200 × 1200 canvas with eight mirrored segments and zero border,
wedge gap and corners. Existing projects keep their saved dimensions and spacing.

**Pattern** offers a 2–32 segment slider, alternate mirroring and pattern rotation.
With an odd segment count, one join cannot mirror its neighbor; an even count
mirrors every join.
**Compose → Arrange → Shuffle** (or **R**) can randomize the pattern's symmetry, twirl,
rings and source framing, its Style, or both. Results stay within legible ranges and favor
lively parts of the photo. Colors stay unchanged, and each press is one Undo step.
**Reset** restores the default pattern and shuffleable style settings.
**Twirl** bends and splits the pattern. **Twirl** winds the wedges into a spiral, up to
360° either way. **Shift** and **Shrink** work on concentric rings: Shift turns each ring by a
share of a segment relative to the one outside it, and Shrink repeats the pattern in
ever smaller copies towards the center. **Rings** sets how many there are (2–12) and
becomes available once Shift or Shrink is used. The four combine freely, and the Gap and
Corners settings follow the bent wedges and rings.
**Source** has horizontal and vertical pan sliders (-100% to 100%), zoom
(25%-400%), and rotation. The eye tab contains a draggable framing preview,
flip buttons and **Replace source**. The flip buttons flip the source horizontally
and/or vertically in every wedge and show which flips are active. Reset buttons restore symmetry, twirl or neutral source framing. Arrow
keys move the focused framing preview; Shift makes larger adjustments. Reflected
source wrapping prevents empty sampling
areas when reframing. Source replacement asks for confirmation, retains the
other pattern settings, colors and Canvas settings, and can be undone. New and
replacement sources start with 8 segments, horizontal pan -35%, vertical pan
65%, source zoom 50% and source rotation 60°.
**Reset framing** resets source pan, zoom and rotation, leaving the Pattern flips
and alternate-mirroring choice unchanged.
Projects saved with source zoom below 25% open at 25%, with a notification.

### Live camera

Start from the landing page's **camera icon**, or open **Add → Live camera**
in an existing Kaleidoscope. Allow camera access when prompted; HTTPS or
localhost is required. The camera icon or **Cancel camera** cancels a pending
request. If the requested front or rear camera is unavailable, the app reports
the problem and tries to restore the previous camera.

The live feed follows the current pattern, framing, colors and filters. The
same segment and source defaults apply when live mode starts; switching cameras
preserves the current settings.
Continue editing as usual; the translucent camera controls remain over the artwork.
On mobile, canvas view controls are hidden while the camera is active:

- **Shutter** captures a frame as the editable source and stops the camera. The
  current pattern, framing, colors, filters, canvas settings and view remain
  unchanged, and Undo restores the previous source.
- **Switch camera** changes between the rear and front camera when available.
- **Live ×**, Escape, or a tap outside the artwork stops the camera and returns
  to the previous source, or to the start page if there was no source. Dragging
  outside still navigates the canvas. The camera also stops when leaving or
  reloading the page.

In live mode, Shuffle chooses source zoom between 25% and 100%. Style shuffling
is off by default but can be enabled in **Compose → Arrange**; the previous shuffle
choices return when live mode ends.

The landing-page shortcut uses a temporary neutral source until a photo is
captured. Live video is not saved in projects or recovery:
capture a photo to keep it as the editable source. PNG/JPEG exports made during
live mode use the current camera frame.

Frame the source directly on the artwork: drag to move, scroll or pinch to zoom,
twist to rotate, or use arrow keys to move. All wedges update live, with no crop
toolbar. Each gesture follows its starting wedge, including mirrored wedges and
source flips, twirl and rings, and creates one Undo step. A brief first-use tip explains the
gestures. Use the canvas zoom rail or start a gesture outside the artwork to
navigate the view instead.

Pattern and source rotation gently snap near multiples of 15° when dragging.
Use the adjacent editable angle field or the slider's arrow keys for any whole
degree from −180° to 180°. Press Enter or leave the field to apply an exact value.

**Symmetry / Twirl / Source** are separate Pattern tabs. **Compose → Color / Filter** adjust the single
source. The live artwork remains visible. **Canvas**
retains size, outer shape, border, shared gap color, wedge gap and wedge corners.
Large gap/corner requests are visually limited to keep wedges meaningful, without
changing the requested values.

Pattern edits use the same resets, Undo/Redo, local recovery and Save workflow.
Editable projects store one original source and nondestructive pattern parameters;
PNG/JPEG use the resolution chosen in Save. Switch modes from the Add menu or start
again from home; opening a project restores its own mode.

## Canvas and export

**Size** offers visual proportions (Square, Story, Wide, A4, A4 wide), exact Width/Height with an aspect lock, **Swap width and height**, and the current dimensions. Resize handles appear on the artwork while Size is open. **Spacing → Border & gap** holds the outer **Border**, image **Gap** and **Link**, which keeps them equal. **Spacing → Color** offers their shared color: neutral swatches, colors picked from your photos, a custom color, and Transparent.

**Shape** contains only the outer **Outline** slider and independent image **Corners**. Outline rounds equal-radius corners from a sharp rectangle (0%) to a pill (50%), then smoothly expands into a true ellipse (100%), without moving or changing the images. Existing projects with intermediate Outline values use this updated progression when reopened. For a circle, choose Square under Size; the outline reaches a circle at 50% and remains circular through 100%. The border follows the silhouette inside the canvas; tiny canvases show an effective-width limit without discarding the requested width. Transparent corners display a checkerboard. Hidden divider portions appear there as dashed editor-only guides: hover or tap them to reveal the normal handles. With the canvas focused, Tab opens those handles; Page Up/Down on a handle selects another hidden divider. These guides never appear in downloads or change saved geometry.

On phones and short landscape windows an open tool takes the dock's place. Its icon leads the row, followed by the tool's tabs or controls; tap the icon to return to the full dock (from Adjust, to the photo's tools). Trays scroll when space is limited.

The editor logo returns to the main page, asking for confirmation when images are present. Cancelling leaves your work intact.

**View**, available from the eye icon on both the main page and editor, provides a Light/Dark switch, **Show grid**, **Snap to grid**, **Help**, and Automatic recovery. Snapping is on by default: layout dividers and junctions align to the composition grid even when it is hidden. Turn it off for unsnapped movement; grid visibility is independent. These are browser-local preferences, not collage edits: they do not enter Undo history or saved projects. Light is the default; a previously saved System preference is resolved once and saved as Light or Dark. View can be opened and dismissed without finishing an active Crop or Resize operation.

**View → Help** (or **?**) opens a centered dialog with **Quick guide** and **Shortcuts & gestures** tabs. The guide introduces collages, kaleidoscopes and the app's options, then follows opening photos, arranging, refining and saving for the current mode. Each stage has an **Explain** link with short, practical instructions; explanations expand in place, one stage at a time. **About the app** explains the two modes and local editing. Tool links close Help, open the relevant controls and briefly highlight them; Crop and Adjust require a selected photo. Opening Help does not finish active edits. Arrow keys switch its tabs, Escape closes it, and focus returns to the opener.

View controls sit at the bottom right; narrower windows leave out the plus and minus buttons, so pinch, scroll or use the `+` and `-` keys. Tap or click its percentage to **Fit**; there is no separate Fit button. Zoom the canvas from 25%-800% relative to Fit, without scaling the controls or changing exported dimensions. In the default **Edit mode** (pencil), drag the background, Space-drag, or middle-button drag to pan. In Collage, scroll or pinch changes the view unless Crop is active and starts inside the collage. In Kaleidoscope, scroll or pinch starting on the artwork frames the source.

Notifications appear at the top of the window. Dismiss them with their close button; they also disappear automatically, with the timer paused while hovered or focused. Additional notifications wait until space is available.

Switch the view controls to **View mode** (magnifier) to drag, pinch, or scroll anywhere on the artwork to navigate the canvas without changing images, crop, or separators. Use arrow keys on the focused canvas or switch to pan, and plus/minus on the canvas to zoom. Switch back to Edit to resume editing; an open Crop remains intact. The mode works in either workspace and does not change the project or history.

In Edit mode, drag three fingers up or down on the artwork to increase or decrease border and gap together, or the segment count in Kaleidoscope. The gesture is one undo step and is unavailable during Crop. Some devices reserve three-finger gestures for the operating system.

**Immersive mode** expands the artwork to fill the workspace without stretching it, hiding the header and dock. Some artwork may extend beyond the screen; use View mode to navigate, or Fit to see the whole canvas. Contextual editing controls remain available when needed. The app requests browser fullscreen where supported; if it is unavailable, immersive view still works. Exit with the same button or Escape. Your previous zoom is restored, and neither mode affects the project, history, or export.

New collages and Kaleidoscopes default to a 1200 × 1200 editing canvas. Size offers Square, Story, Wide and A4 in both orientations; swap width and height to change orientation. Presets use modest editing dimensions for responsiveness. Older projects retain their saved sizes, while large canvases are drawn at a reduced interactive resolution. Custom editing dimensions are limited to 8192 px per side and 16,777,216 pixels total; a browser may impose a lower canvas limit.

**Save** offers Project / PNG / JPG format buttons, with JPG selected by default, an image preview, and one explicit Download button. For images, open **Options** to choose Screen (1920 px longest edge), Large screen (3840 px), Print (4960 px), or Editing size; the exact output dimensions are shown. The aspect ratio is retained and the artwork is rendered again from the original sources, not enlarged from the editing preview. The quality of the originals limits available detail; set the physical print size in your printing application. Very large outputs may exceed your browser's canvas limits. Resolution choices do not change the editable project or history. Projects retain sources, layout and edits; images cannot restore editable structure. PNG preserves transparency. JPG always uses maximum quality and the current border/gap color behind transparent pixels, without extra quality or background controls. The filename field shows the complete suggested name, including local date/time, milliseconds and extension, for example `kollageen-collage_2026-12-23_21-17-33-351.jpg`. You can edit it; changing formats updates the extension visibly, and downloading uses exactly the displayed name without hidden additions. Grid, editing controls and separator guides never enter downloads, regardless of workspace zoom. A download-started message is not proof the browser saved the file.

Editable files can be large because original image data is included. Use **Add** in the editor to reopen one. Opening another project or returning home requires confirmation where needed. Home clears the editor and undo history, but keeps the last complete local recovery copy.

Project downloads use a binary MIME type with the `.kollageen` filename to avoid Safari adding a JSON extension. The download URL stays available for one minute so mobile browsers can finish handing it off. If the browser nevertheless renames a file, open it directly without changing its extension.

The crossed **Transparent** option next to Canvas's border/gap color leaves those areas transparent in PNG, including mesh arrangements and Kaleidoscopes. JPG replaces transparency with white. This setting is undoable and retained in projects and automatic recovery.

**Adjust → Color** includes **Applied to all images**. Turning it on copies the selected image's brightness, contrast, saturation, hue, sharpness and opacity to every image; one Undo restores their previous individual values. Subsequent color edits and resets affect all images, and added/replaced images inherit those values. Transforms, crops, layout and image order are unaffected. Turning it off keeps the applied colors and returns to independent editing. The scope and values persist in projects and local recovery.

**Adjust → Filter** (**Pattern → Filter** in Kaleidoscope) gives a photo one artistic look: **Halftone** prints it in colored comic dots, **Riso** in three grainy inks that tie different photos together, **Cartoon** uses flat colors with bold outlines, **Hand-drawn** ink contours and cross-hatching, and **Oil** brush strokes that follow the shapes. **Amount** blends the look with the original photo, and **None** removes it. **Applied to all images** shares one filter across the collage, including images you add. Color adjustments apply on top of the filter. In Kaleidoscope the source is filtered before it is mirrored. Dots and strokes scale with the photo, so downloads match the editor. Each effect is drawn once per photo, at up to 2048 px (1280 px in collages of more than 8 photos), entirely on your device. Filters need WebGL 2; without it photos appear unfiltered and the saved choice is kept.

New projects use version 2 with explicit Collage or Kaleidoscope mode, outer shape and color scope. Kaleidoscope projects require one source and complete valid pattern parameters; older kaleidoscope-named collage layouts remain ordinary Collage layouts. Older version 2 files without scope and version 1 projects default to independent colors without changing per-image edits; version 1 retains rectangular artwork. Unsupported versions/modes, invalid pattern parameters and malformed/inconsistent global colors are rejected before replacing current work.

Completed edits are automatically preserved in one browser-local recovery slot and resumed on refresh/later return, fitted with empty undo history. Unfinished Crop/drag previews are excluded. Original image sources are stored without re-encoding and reused across checkpoints. This uses native IndexedDB, including direct-file use where the browser permits it; no server or storage library is required.

Expand **View > Automatic recovery** for an explanation, the last complete checkpoint, retry, or confirmed **Forget local copy**. This browser-local copy helps resume work; it is not a downloaded backup. Forget leaves current work, downloads and preferences untouched; preservation resumes only after your next completed edit. A competing tab cannot silently replace the copy: **Take over** requires confirmation. Web Locks coordinate live writers where supported; the conservative IndexedDB ownership fallback can require takeover after an interrupted session.

Local recovery belongs to this browser/profile and app location, not an account or the whole device. Private browsing, clearing browser data, storage eviction/restrictions, or moving the app can remove access. Writes are coalesced for 200 ms after completed edits; closing/crashing before a transaction commits can lose pending changes. A navigation warning is requested while changes are pending, but browsers may suppress it. Storage failures keep the previous complete copy and show recovery actions; editing and downloads remain available. Download `.kollageen` projects for portable backups: automatic recovery never downloads files or writes back to an opened file.

GitHub Pages runs `node scripts/build-site.js _site` before publishing. A deterministic content version is added to script, stylesheet, nested CSS, font, and landing-image URLs; changing any source asset invalidates the deployed asset set without clearing local recovery or preferences. Local direct-file use remains unchanged. Cache busting takes effect when the browser retrieves the new HTML; an already-open page needs a reload.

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
| `Enter` | Focus the selected image's tools |
| `Esc` | Close controls or cancel the active crop/resize operation |

Use `Shift` with arrow keys for larger crop, separator, or resize adjustments where supported.
The same dialog lists touch gestures; open it from **View** or press `?`. Keyboard editing remains available with an attached keyboard.

## Project structure

```text
.
├── README.md
├── docs/                 Current behavior, interaction, and design references
├── start-dev-server.sh   Optional Python development server
└── src/
    ├── index.html
    ├── assets/           Bundled typeface and sample images
    ├── css/              Layered foundation, theme, start page and editor styles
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
