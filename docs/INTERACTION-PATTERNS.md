# Interaction patterns

This describes interactions implemented by the current app. Exact presentation and timing are defined by the styles in `src/css/` and may change with the UI.

## Landing page

- **Open images** opens the local file picker. It accepts images or one `.kollageen` project; dropping files anywhere on the page does the same.
- **Collage** and **Kaleidoscope** choose what opened images become. The artwork on the page previews the chosen mode.
- The layout picker shows one image count at a time. A layout opens an empty composition; clicking an empty section opens a file picker for it.
- The sample artwork has a pause button, stops when off screen, and stays still when reduced motion is requested.

## Selecting and editing images

- One click or tap selects a photo and shows its tools: Crop, Adjust, Replace, Remove and, when geometrically available, More. More holds Merge and Break apart and says what each does to neighboring photos.
- The tools sit outside the photo when there is room. At phone width they take the dock's place.
- Showing the tools does not move keyboard focus. Arrow keys select photos and `Enter` moves focus into the tools.
- Crop mode acts directly on the selected image in its section. Drag pans; wheel/scroll or pinch zooms; a two-finger twist rotates. Zoom, rotation, 90° turns and flips are also available under **Adjust → Transform**.
- Crop **Done** commits the current changes; **Cancel** and `Esc` restore the pre-crop transform.
- Adjust applies changes immediately. The reset at the end of its tab row affects only the open tab. On phones, its icon returns to the same photo's tools.
- Dragging an image onto another swaps the images, retaining each image's own adjustments. Touch swapping uses a brief hold before dragging.

## Layouts and separators

- The Layout tray shows presets with the current photos, and opens by itself after starting a collage from several images.
- Layout changes, swaps, undo and redo move photos to their new places. The change itself is applied at once, so the animation never delays editing.
- Applying a layout changes the section geometry while retaining images, image edits, and canvas settings.
- Separator handles appear when hovering near a separator or tapping one on touch devices. The center handle adjusts a shared boundary; junction handles move connected boundaries or slide along a canvas edge.
- Movement snaps to the 16 × 16 grid when possible, even when grid lines are hidden. The editor constrains moves to valid sections; a guide is shown when a snap is made.
- Separator handles and guides are editor-only. `Tab` and arrow keys operate focused handles; `Shift` makes larger keyboard moves. `Esc` dismisses controls or cancels an active drag.

## Dock, trays and canvas settings

- Each dock tool opens one tray; choosing another tool switches to it, and choosing the same tool again closes it. The artwork eases up to make room.
- The dock's **Add** action opens images or a project and is separated from the editing tools on desktop and phones.
- On phones and in short landscape windows, the open tray replaces the dock. The tool's icon comes first in the row and returns to the full dock.
- Changes preview immediately. Border and gap are linked unless **Link** is turned off.
- **Size** offers shapes, dimension fields and handles on the artwork. The lock keeps the aspect ratio.
- Colors suggested in **Spacing** come from the photos in the collage and are computed on the device.
- A slider's reset icon appears once its value differs from the default. Double-click or double-tap also resets it.
- In Kaleidoscope, every Pattern tab has a reset at the end of the tab row: Symmetry, Twirl, Source framing or Color. Flips are kept when source framing is reset.
- The small source preview is left out on phones, where the artwork itself can be dragged, pinched and twisted.

## View controls

- Zoom, Edit/View mode and Immersive sit at the bottom right. Clicking the percentage fits the artwork.
- **View** holds Light/Dark, Show grid, Snap to grid (on by default), Help, and Automatic recovery. Snapping and grid visibility are independent browser-local preferences. It has no zoom controls.
- Help opens in the center on every screen. Its Quick guide introduces the app and follows Add, Arrange, Refine and Save for the current mode. Each stage has an Explain disclosure with practical instructions; one stage expands at a time. Tool links open and briefly highlight the relevant controls. Its Shortcuts & gestures tab shows `⌘` on a Mac and `Ctrl` elsewhere. On narrow screens the touch gestures come first.

## Dialogs, file operations, and history

- Adding dropped images to the editor requires confirmation. Opening another project and returning home with images also require confirmation.
- Undo/redo is available through the editor controls and keyboard shortcuts, with a history depth of up to 50 states. Outside active edits, a two-finger tap on the canvas also undoes the last change.
- `Ctrl`/`⌘` + `S`, `O`, and `E` save, open, and export respectively. `?` or **View → Help** opens the guide and shortcut reference.
- Save shows a preview, three formats and one Download button. Resolution and filename are under **Options**. Clicking outside Save or Help closes it.
- Status messages appear for successful operations and errors. Browser storage errors are reported when theme preference cannot be retained.

## Accessibility and input

The app provides semantic buttons and labels, keyboard-accessible controls, focus management for dialogs and panes, and pointer/touch support. Specific gesture availability and canvas size limits depend on the browser and device. No formal WCAG certification is claimed.
