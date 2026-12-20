# Interaction patterns

This describes interactions implemented by the current app. Exact presentation and timing are defined by the styles in `src/css/` and may change with the UI.

## Landing page

- **Add images** opens the local file picker; dropping image files on the landing page starts a collage.
- A layout card opens an empty composition for that image count. Clicking an empty section opens a file picker for that section.
- **Open collage** accepts an editable `.kollageen` project. Dropping a project requires it to be the only dropped file.

## Selecting and editing images

- Pointer hover reveals an image edit control. Selecting/tapping an image also makes it available for editing.
- On mobile, image actions appear in a horizontally scrollable dock below the collage, leaving the canvas visible.
- The edit controls offer crop, adjustment/transform, replacement, removal, and—when geometrically available—merge or break apart.
- Crop mode acts directly on the selected image in its section. Drag pans; wheel/scroll or pinch zooms; a two-finger twist rotates. The slider controls and 90° rotate/flip buttons are also available in the adjustment pane.
- Crop **Done** commits the current changes; **Cancel** and `Esc` restore the pre-crop transform.
- The adjustment pane applies changes immediately. On mobile it opens full screen with a live collage preview. Transform and color resets are independent.
- Dragging an image onto another swaps the images, retaining each image's own adjustments. Touch swapping uses a brief hold before dragging.

## Layouts and separators

- Applying an arrangement changes the section geometry while retaining images, image edits, and canvas settings.
- Separator handles appear when hovering near a separator or tapping one on touch devices. The center handle adjusts a shared boundary; junction handles move connected boundaries or slide along a canvas edge.
- Movement snaps to the 16 × 16 grid when possible, even when grid lines are hidden. The editor constrains moves to valid sections; a guide is shown when a snap is made.
- Separator handles and guides are editor-only. `Tab` and arrow keys operate focused handles; `Shift` makes larger keyboard moves. `Esc` dismisses controls or cancels an active drag.

## Canvas settings and resize

- Settings changes preview immediately. Border and gap widths are linked unless unlinked.
- Resize supports edge/corner dragging, dimension fields, and keyboard-operated handles. Typed dimensions preserve the aspect ratio by default; the checkbox disables that constraint.
- On mobile, resize, arrangements, export, and settings use full-screen panels. Resize keeps a draggable canvas preview; selecting an arrangement returns to the canvas.
- `Done` commits a resize. `Esc` or **Cancel** restores the previous size.

## Dialogs, file operations, and history

- Adding dropped images to the editor requires confirmation. Opening another project and returning home with images also require confirmation.
- Undo/redo is available through the editor controls and keyboard shortcuts, with a history depth of up to 50 states. Outside active edits, a two-finger tap on the canvas also undoes the last change.
- `Ctrl`/`⌘` + `S`, `O`, and `E` save, open, and export respectively. `?` opens the shortcut dialog.
- Status messages appear for successful operations and errors. Browser storage errors are reported when theme preference cannot be retained.

## Accessibility and input

The app provides semantic buttons and labels, keyboard-accessible controls, focus management for dialogs and panes, and pointer/touch support. Specific gesture availability and canvas size limits depend on the browser and device. No formal WCAG certification is claimed.
