# Kollageen requirements

Planning baseline: 2026-12-23. This document distinguishes verified current behavior from
approved target behavior. **P1 shared sliders/history and the P2 preview-first
pane/View foundation, P3 canvas navigation, P4 Canvas/Shape, and P5 unified
Open/drop/paste and Save are implemented/testable;
the complete R-01 through R-12 target is not yet delivered.** Delivery evidence,
remaining device checks, order, and release gates are in the
[implementation roadmap](./IMPLEMENTATION-ROADMAP.md).

The source is authoritative for what runs today; this document is authoritative for
the agreed changes. Other interaction/design references describe the current app until
updated during the relevant implementation phase.

**Presentation update, 2026-12-24:** the [UI redesign decisions](#ui-redesign-decisions-2026-12-24)
replace the navigation, pane and dialog presentation described elsewhere in this
document. Data, export, history, recovery and gesture requirements are unchanged.

## 1. Current implementation and constraints

### Verified baseline

- Local, client-side HTML/CSS/vanilla JavaScript and Canvas 2D; no account, upload,
  backend, package installation, or build step. Both direct opening of
  `src/index.html` and serving `src/` are supported.
- Image import is capped at 20. Empty sections accept an image; replace, remove,
  swap, merge, break apart, preset arrangements, custom geometry, and constrained
  separators exist. Break apart can create more than 20 image instances.
- Landing layouts are grouped by 2-9 images; editor presets match the image count.
  Custom arrangements can survive image additions/removals when geometry permits.
- Crop provides drag/pan, wheel/pinch zoom, two-finger rotation, keyboard panning,
  Done/Cancel, and Escape rollback. Zoom is 50%-400%; rotation and flips exist.
- Adjust previews transforms and brightness/contrast/saturation/hue/sharpness/opacity immediately.
  Brightness, contrast and saturation range from -100 to +100; hue ranges from
  -180 to +180 degrees, and sharpness and opacity from 0% to 100%. Transform and color resets
  are separate. Adjust has no Done button: closing, outside-clicking, or Escape
  retains completed live edits. An interrupted slider gesture can still cancel.
- Releasing a slider drag outside a pane must not dismiss the pane or activate
  the control underneath; a new outside click still dismisses normally.
- Completing a canvas-handle drag retains the preview's on-screen position and
  size where view zoom and visibility limits permit; the opposite edge remains
  the anchor. Cancelling restores the drag's starting size and view.
- A separator junction must not be trapped by hidden subdivisions of a merged
  image. If moving it alone is invalid, connected straight boundaries may adjust
  together while preserving valid sections and the existing topology. Boundary
  junctions may reach a canvas corner by moving intervening hidden subdivisions,
  without crossing another visible junction or losing splittable sections.
  Corner junction handles remain available after release and can be moved back
  along either adjoining canvas edge using dragging or arrow keys, including
  after saving and reopening the arrangement.
  Nearby junction dots overlap at their actual junction positions rather than
  pushing each other apart or displacing boundary dots outside the canvas.
- New Collage and Kaleidoscope canvases default to 1200 x 1200. Square, Mobile,
  and A4 presets use modest editing dimensions; Mobile and A4 offer both orientations.
  Older preset IDs and dimensions remain compatible without being selectable.
  Swapping dimensions updates the displayed orientation for paired presets.
  Larger canvases use a reduced-resolution interactive rendering.
- Custom dimensions are whole numbers, 1-8192 px per side, at most 16,777,216 pixels
  total, subject to potentially lower browser/device limits. Existing preset
  dimensions are retained; the custom-size area cap is not a new cap on presets.
- Border and gap initially share 15 px, can be unlinked, and expose 0-100 px sliders.
  Their color is shared. Existing 0-1000 px corner radius rounds image sections,
  not the outer collage silhouette. The optional 16 x 16 grid is editor-only.
- Version 2 `.kollageen` JSON files embed source images, layouts, settings, and edits,
  with explicit Collage mode and outer shape. Version 1 imports remain supported
  and default to rectangular artwork.
  PNG/JPEG export uses the selected output resolution; JPEG quality is fixed at 100%.
  The crossed Transparent border/gap option preserves alpha in PNG and uses
  white behind transparency in JPEG.
  Editor guides are excluded. History retains up to 50 previous states.
- P5a automatically checkpoints completed edits in native IndexedDB and resumes one
  editable document. This is separate from portable project downloads. Grid and
  Light/Dark Appearance remain independent small local preferences outside document
  settings/history. View owns both; landing repeats only Appearance.
- P1: all ten original sliders share definitions, formatting, accessible Reset
  buttons, and double-click/double-tap reset. Continuous edits and the color Reset
  are grouped in history; Crop/Resize previews are excluded from committed
  snapshots. P4 adds the eleventh shared slider and version 2 downloads; P5/P5a
  deliver the separate Open/Save consolidation and automatic local recovery.
- P2: editing panes preserve one interactive canvas in the workspace. Compact
  portrait uses bottom sheets; short landscape uses side panes. Header history
  and View stay reachable. Panels are non-modal, scroll independently, and follow
  visual-viewport height changes. Local SVG action icons replace transform/close
  glyphs; shortcut-help affordances are desktop-only. Native mobile keyboard,
  browser chrome, and assistive-technology qualification remain outstanding.
- P3: view-only 25%-800% canvas Zoom/Fit, pan, shared screen mapping, and Crop/view
  gesture routing are implemented. The originally reported native crop drift
  remains unreproduced; native Safari qualification is outstanding.
- P4: one Canvas pane owns presets, orientation, live dimensions,
  aspect lock, direct handles, border/gap, and Image corners. Separate Resize,
  duplicate size fields, Apply size, and Done are removed. Dismissal retains
  valid edits; cancelling a handle drag restores just that drag. Shape independently
  interpolates rectangle to true ellipse/circle, with an inset border, masked hit
  testing, checkerboard transparency, clipped-divider access, and version 2
  persistence. PNG retains alpha; JPEG uses the border/gap color for transparency.
  Unified Save is delivered by P5.
- P5: one Open picker/classifier handles image and project files across landing,
  editor, drop and file-bearing paste. Images offer Add to current collage or
  Create new collage, with the selected count and replacement warning;
  replacement projects retain staged validation/confirmation. Invalid
  batches are rejected together and images decode before atomic addition. Generic
  MIME types use supported filename extensions and preserve original bytes with
  an image data-URI MIME type suitable for project reopen. Optional clipboard
  reading is user-activated, deduplicates alternate formats per clipboard item,
  and reports denial/unavailable data. Save owns project/PNG/JPEG download,
  timestamped filename, dimensions and image preview. Images can also be copied
  to the clipboard as PNG at the selected resolution; JPG selection uses the
  border/gap background color in the copied image. JPEG downloads use fixed
  maximum quality and the same background color.
  Clipboard OS delivery and native mobile/browser qualification remain open.
- P5a: revision-checked atomic local checkpoints reuse original sources. Completed
  edits, Undo/Redo, imports and deliberate empty layouts are preserved; unfinished
  previews and home's blank reset are excluded. Refresh resumes fitted with no
  selection, panes or history. Save exposes compact preservation details, retry
  and confirmed Forget; confirmed takeover protects competing writers. Storage
  errors retain the previous complete checkpoint and do not block editing or
  downloads. Legacy migration removes the old copy only after a committed
  replacement. Direct-file Chromium checks passed; native Safari/device storage,
  actual quota exhaustion, lifecycle termination and the complete R-12 matrix
  remain release-qualification work.
- P6: Color includes Applied to all images. Enabling copies the selected absolute
  brightness/contrast/saturation/hue/sharpness/opacity tuple, and edits/resets share one
  scope-aware model path. Added/replaced images inherit canonical values;
  transforms and rendering filters are unchanged. Scope changes and bulk edits
  are undoable and included in project/local-recovery snapshots. Older documents
  default to independent colors; malformed or inconsistent global data is rejected.

### Planning-baseline findings and delivered follow-up

| Area | Evidence and consequence |
| --- | --- |
| Canvas settings | P4 consolidates Settings/Resize into one live Canvas pane and adds independent outer Shape, conforming borders, masked artwork/hit testing, and shape persistence. |
| Mobile panels | Baseline: full-screen Canvas settings and pane-specific Adjust/Resize preview reparenting. P2 replaces these with preview-first panes and a permanent workspace canvas; all five editing panes were checked at the five R-01 viewport sizes. |
| Landscape | Baseline: 844 x 390 selected desktop controls. P2 considers short height/coarse pointers as well as width, uses a landscape side pane, and hides shortcut-help affordances in compact/coarse presentation. |
| Zoom/crop | P3 adds independent canvas-view navigation and shared overlay/input coordinates. Crop/view ownership is locked per gesture. The original drift report still needs native reproduction before claiming its root cause or fix. |
| File opening | One Open picker handles images/projects. Picker, drop and Paste share classification; editor image batches offer Add to current collage / Create new collage, while projects retain replacement confirmation. |
| Clipboard and recovery | P5 handles supplied clipboard files; P5a replaces the old conditional restore command with automatic IndexedDB preservation/resume, explicit failures, writer takeover and Forget. Native clipboard delivery and cross-browser recovery qualification remain open. |
| Settings ownership | View owns Zoom/Fit and browser-local Grid/Dark mode, outside project/history. P4's first slice unifies Canvas and Resize; shape-aware rendering remains pending. |
| Dependencies | Scripts/styles are repository-local; the source review found no remote font/library imports or network request APIs. The SVG namespace URI is an identifier, not a network dependency. Offline behavior still needs a release check. |
| Sliders | Baseline: range definitions, formatting and CSS were duplicated, with no shared reset interaction. P1 consolidates these in `src/js/sliders.js` and `src/css/sliders.css`; property mutation remains with the owning editor. |
| Kaleidoscope | `caleidoscope_4`/`caleidoscope_8` layout definitions exist, but are not a dedicated single-source radial editor. Their presence does not satisfy R-10. |
| Existing validation | Node's built-in tests under `tests/` cover imports/projects, crop/transforms, resize, swapping, and separator controls/geometry; real touch/browser rendering needs additional validation. |

These are source-review findings and limited browser-emulation observations, not a
completed physical-device usability audit.

## 2. Confirmed product decisions

1. Keep canvas dimensions independent from outer-shape roundness. A square preset
   plus maximum roundness yields a circle; non-square dimensions yield a true oval.
   Image-section corner rounding remains separate.
2. Mobile editing is preview-first: portrait bottom controls sheet, landscape side
   panel, fixed editor chrome, and independently scrolling controls.
3. Unified Open offers adding images to the current collage or creating a new one; a project
   replaces the document after confirmation. Merge standalone Add into Open;
   retain only targeted Replace and empty-section import actions. Clipboard files
   follow the same routing and confirmation policy as dropped files.
4. **Applied to all images** immediately copies absolute color values, including
   opacity, and remains a saved project scope inherited by new/replaced images.
5. Kaleidoscope is a dedicated single-image radial workflow, not another multi-image
   arrangement. Reuse shared Canvas, color, slider, Save, and view controls.
6. Random arrangement generates new valid geometry for the image count; it does not
   merely pick a preset or shuffle image identities.
7. Adjust and unified Canvas settings auto-apply; dismissal keeps valid edits.
   Collage Crop retains explicit Done/Cancel. Kaleidoscope source framing applies
   directly on the artwork, with Undo per gesture.
8. In Collage with Crop active, a pinch starting **inside the collage** zooms the cropped
   image; a pinch starting **outside the collage in the workspace** zooms the canvas
   view. Without Crop, pinch zooms the canvas view. In Kaleidoscope, pinch or wheel
   starting on the artwork always frames the source; outside it navigates the view.
   Toolbars and panel scrolling are not workspace gestures.
9. Outside the shaped silhouette, PNG is transparent; JPEG uses the border/gap
   color, or white when that color is Transparent. Transparent borders/gaps also
   retain alpha in PNG. Both retain rectangular pixel dimensions.
10. A compact **View** utility groups Zoom/Fit, Guides, and Appearance. Canvas
    contains artwork settings only; there is no separate generic Settings menu.
11. Grid visibility and Theme are local browser preferences, outside project files
    and document history. Theme exposes a Light/Dark switch, without System. Legacy project grid
    values do not override the local preference; artwork is unchanged.
12. The distributed app stays standalone, offline-capable, and dependency-free:
    no backend, required local server, external services, or third-party packages.
13. Native Paste accepts images or one `.kollageen` file when the browser exposes
    its file data. Do not expose a separate Paste button on landing or in the
    editor menu; never access the clipboard in the background.
14. Automatically preserve and resume one current editable document on this device
    after refresh or a later visit. Restore completed document edits and its mode,
    not Undo/Redo history, view/panel state, or unfinished Crop changes. Storage
    limitations must be visible; portable project downloads remain necessary.

### Navigation and settings ownership

The [UI redesign decisions](#ui-redesign-decisions-2026-12-24) supersede the
presentation described here; scope and persistence still apply.

This was the canonical target arrangement, replacing earlier plans that retained
Add navigation or placed Guides in Canvas. Desktop and mobile use the same labels,
group order, underlying actions, and state; only presentation changes.

| Home | Contents and order | Scope and persistence |
| --- | --- | --- |
| Open | One picker for image files or one `.kollageen` project; Add to current collage / Create new collage image choices; no separate Paste button | Picker/drop/native paste share routing and explicit add/new decisions; projects replace after confirmation |
| Canvas | Size & orientation; Shape; Border & spacing; Image corners | Artwork; saved in the project and Undo history; affects export |
| Arrangement | Presets; Random arrangement/Generate again; Reset to grid | Collage geometry; saved and undoable; absent in Kaleidoscope |
| Save | Project / PNG / JPG format buttons, JPG selected by default; timestamped filename, dimensions, image preview and explicit Download | JPEG quality is fixed at 100% and its background matches border/gap color; output controls do not create document-history entries |
| View: Zoom | Zoom level, Zoom in/out, Fit | Session view state; not saved, exported, or undoable |
| View: Guides | Show grid, with 16 x 16 and existing snapping behavior explained | Local browser preference, initially off; not saved in projects, exported, or undoable |
| View: Appearance | Icon-only sun/moon switch: sun = Light, moon = Dark; accessible Dark mode name | Local browser preference, initially Light; never changes artwork/export |
| View: Automatic recovery | Recovery explanation, latest completed checkpoint, retry/takeover and confirmed Forget local copy | Browser-local recovery, distinct from downloaded backups; does not modify the current artwork |
| Selected image: Adjust | Transform and Color tabs; Color includes Applied to all images | Artwork; saved and undoable; tab choice is session-only; no parallel global Color menu |
| Selected image: actions | Crop, Adjust, Replace, available merge/break-apart, Remove | Contextual editing only; destructive actions remain clearly separated |
| Kaleidoscope tools | Pattern; Source framing; source Color through the shared Adjust controls | Mode-specific artwork; shared Canvas/View/Save remain in their normal homes |

- Desktop groups Open/Save as file actions, Canvas/Arrangement as composition
  actions, and View as a compact workspace utility; keep Undo/Redo directly
  reachable. Save is the primary visual action. Do not expose every sub-setting
  as another header icon.
- Use a plain folder icon for Open, without an embedded arrow. The header View
  utility is an icon-only eye button with an accessible name and tooltip.
  The editor logo returns home through the existing confirmation safeguards;
  remove separate Back arrows and duplicate home drawer entries. Keep the logo
  available at narrow mobile widths and restore focus to it if navigation is cancelled.
- Mobile uses corresponding Files, Composition, and Workspace drawer groups in the
  same order. Keep history reachable outside the drawer; expose Save directly when
  space permits without sacrificing touch targets or preview. Avoid cascading
  hover menus and duplicated entries in the same presentation.
- View is a lightweight grouped popover/sheet, not another full editing workspace.
  Keep Zoom/Fit shortcuts near the canvas bound to the same actions/state. Opening
  View must not commit/cancel Crop or erase an active pane's edits.
- On the landing page, expose only Appearance through a small utility using the
  same preference control. Do not show irrelevant zoom/grid or a second theme
  implementation. Keyboard shortcut help remains desktop-only and secondary.
- Use labelled sections and progressive disclosure for infrequent options, not
  a deeply nested settings tree. Show the active edit target and color scope.
  Avoid generic gear menus that mix image edits, document output, and preferences.
- Replace the conditional legacy browser-restore navigation with automatic resume
  and a quiet restoration notice. Put detailed local-preservation status and
  **Forget local copy** in View > Automatic recovery, not Save or another
  top-level Recovery/Restore menu.
  Keep one current local document, not recent-file tracking or a project library.

### UI redesign decisions (2026-12-24)

Where an older statement in this document conflicts with this table, the table applies.

| Area | Earlier presentation | Current decision | Affects |
| --- | --- | --- | --- |
| Tools | Desktop side inspector, portrait bottom sheets, landscape side pane | One bottom dock opening one tray at a time on every device | R-01, R-02, R-07 |
| Phones | Header, drawer, dock and status bar together | No drawer or status bar. The open tool replaces the dock, led by its icon | R-01, R-07 |
| Dock | Open and editing tools | Add opens the unified file picker and is separated from Size, Shape, Layout and Spacing on desktop and phones | R-01, R-05, R-07 |
| Canvas | Size, Border, Gap and Shape groups | Size, Spacing (including border and gap color) and Shape tools. Dimensions and image count are shown in Size on wide windows | R-02 |
| Size presets | Select menu | Equal-width shape buttons; exact fields and handles remain | R-02 |
| Selected photo | Hover pencil or edit button, then a menu | One click or tap shows the tools beside the photo; merge and break apart are under More | R-01, R-07 |
| Slider reset | Visible Reset button on every slider | Icon shown only when changed; omitted from canvas trays below 380 px, where double-tap remains | R-04 |
| Layout | Random, Generate again, Reset to grid; flat color cards | Shuffle, Shuffle again, Reset; thumbnails use the current photos; opens after a multi-image import | R-09 |
| Pattern | Flips beside mirroring; odd-segment note in the pane | Flips under Source; the note is a tooltip, because changing text resized the tray while dragging; one reset position for all tabs | R-10 |
| Save | Side pane with a small preview | Dialog with a large preview; resolution and filename under Options | R-06 |
| View | Zoom, Guides, Appearance | Light/Dark, Show grid, Snap to grid, Help, Automatic recovery. Zoom stays beside the canvas only | R-03, R-07 |
| Help | Desktop-only shortcuts button | Centered dialog from View or `?`; mode-aware Quick guide with tool links, plus Shortcuts & gestures | R-01, R-07 |
| Motion | None on the canvas | Photos move on layout changes, swaps, undo and redo; respects reduced motion | R-01, R-11 |
| Start page | Eight layout groups, separate drop area | One Open action, page-wide drop, animated sample artwork, one image count at a time | R-05, R-10 |

Light remains the default theme. The app stays dependency-free and offline: the
typeface and sample images are bundled, with no build step or external requests.

## 3. Target requirements and acceptance criteria

### R-01. Mobile-first workspace and accessibility

- Audit the complete existing workflow, not just new panels: landing/import, image
  selection, action dock, crop, transforms, separators, swap, merge/split, history,
  arrangements, Canvas, file dialogs, and Save.
- Keep the editor header, view controls, and active controls at stable screen size
  during in-app canvas zoom. The collage must remain visible during Canvas/border,
  Adjust/color, arrangement preview, and Kaleidoscope editing.
- Portrait uses a bottom controls sheet with a compact default height; expanding
  controls must retain a visible preview. Landscape/short-height touch layouts use
  a side panel. Do not equate phone landscape with desktop based only on width.
- Use one shared panel presentation contract. Keep preview separate from scrolling
  form content; avoid nested scrolling, hidden active sliders, and competing
  canvas-reparenting implementations. Only one editing pane is open at a time.
- Respect safe-area insets, dynamic browser chrome, on-screen keyboards, orientation
  changes, and reduced motion. Rotation must retain values, selection, and active
  edits without resetting history or the canvas view unnecessarily.
- Interactive targets are at least 44 x 44 CSS px, preferably 48 px on touch.
  Form input text is at least 16 CSS px on mobile. Do not rely on hover, gestures,
  color alone, or platform-specific glyphs to communicate an action.
- Preserve semantic native controls, labels/units, keyboard operation, visible focus,
  adequate contrast, and focus return. Use modal focus trapping only for truly modal
  surfaces; a non-modal preview-first pane must not make its canvas inert.
- Do not globally disable browser zoom, text scaling, or normal page/panel scrolling.

**Acceptance:** Exercise portrait/landscape at 320 x 568, 390 x 844, 844 x 390,
1024 x 768, and 1440 x 900 CSS px, plus representative physical iOS Safari and
Android Chrome. No unintended horizontal page overflow, covered primary actions,
or loss of live preview. Check keyboard-only operation and 200% browser zoom.
Record exact devices/browser versions in validation evidence; emulation alone
does not pass the touch/browser gate.

### R-02. Unified Canvas panel and outer shape

- Provide one **Canvas** menu/action and one pane containing Size & orientation,
  Shape, Border & spacing, and Image corners. Guides and Appearance belong to View,
  not Canvas. Remove separate Resize and Settings-size entry points and duplicate
  dimension controls.
- On compact screens, use an always-visible **Size / Border / Gap / Shape** tab strip, with Close on
  the same row instead of a separate visible Canvas heading. Show only the active
  tool's controls; do not make scrolling a long form the way to discover functions.
  Support standard keyboard tab navigation, selected-state semantics, and labelled
  panels. Preserve the active tool when reopening.
- On desktop, show those groups together under one compact Canvas header, without
  tabs or additional clicks to reveal controls. Adapt presentation and accessible
  group/tabpanel roles on viewport changes; retain the focused tool on transition
  into a compact layout. Compact landscape keeps the tabbed side inspector.
- Compact Canvas and Kaleidoscope tabs share one segmented-control style: a
  recessed rounded track, evenly sized 44 px minimum targets, and a softly raised
  selected surface instead of a heavy blue underline. Keep the close button
  separate from the track. Preserve clear selected/focus states in both themes,
  arrow-key navigation, and reduced-motion preferences without adding decorative
  icons or taller tab labels.
- Lead with the editable Width/Height pair and an inline aspect-ratio lock, without
  a duplicate read-only size indicator or oversized size heading. Keep presets
  secondary in one compact native dropdown, not a grid of cards. Replace separate
  orientation controls with **Swap width and height** beside the preset dropdown;
  disable swapping for a square. Preserve print presets when swapping dimensions.
- Within Size, place every field label above its control. Use one field style:
  44 px height, 16 px medium-weight values, consistent padding/borders, and matching
  labels. Border's shared color control follows the same style. Compact layouts
  show direct resize handles only in Size; desktop keeps handles available
  alongside the exposed settings.
- Slider readouts use a consistent subordinate 13 px value/unit badge, not the
  larger field-value typography. Reset remains a genuine button with a visible
  border/surface and hover, pressed, and keyboard-focus states. Use padded switch
  rows with at least 12 px horizontal inset; labels must not touch the container.
- Keep editing-pane headers to a compact title/44 px close target. Remove
  redundant live-apply footers and explanatory copy already conveyed by labels.
  Canvas's portrait dock sizes to the selected tool's content, reserving its
  measured height below the preview rather than forcing a tiny fixed-height form.
  Desktop shows all groups in a side inspector; compact landscape uses tabs.
  Desktop scrolling handles shorter windows without hiding groups behind tabs.
  Compact scrolling is a fallback for very small viewports and software keyboards,
  not normal tool discovery.
  Other portrait sheets prioritize preview space while controls scroll independently;
  preserve 44 px slider interaction areas and comfortable label/row spacing.
- Retain presets, custom-size validation, aspect lock, and direct resize handles
  within this path. Invalid/incomplete numeric input must not mutate the canvas;
  show an inline error and retain the last valid preview.
- Size/shape/style changes preview immediately. Close/outside dismissal/Escape keep
  valid changes; no Done is needed. A pointer-cancelled resize restores that drag's
  starting state, not the whole pane session.
- Define **Shape** as a dimensionless 0%-100% slider, default 0%: sharp rectangle
  with equal horizontal/vertical corner radii through 50% (a pill), then smoothly
  to a fully elliptical silhouette at 100%. Existing intermediate values use
  this progression when reopened. At 100% a
  square is a mathematically circular mask and a non-square is a true ellipse,
  not a capsule. Keep Square in the existing Size preset picker, not as a second
  action in Shape; changing shape alone never
  changes dimensions, layout geometry, image identity/order, crop, or color edits.
  The Shape group contains only outer shape and independent Image corners.
- Keep **Image corners** as the separate existing section-corner control. Do not
  relabel/reuse it as outer Shape. Source images are never destructively cropped
  by the outer mask; reversing Shape restores the previous visible composition.
  On shaped canvases, round the final visible section outline after intersecting
  its border/gap inset with the inset outer silhouette. Joins against a circle
  or ellipse must not acquire sharp corners from clipping an already-rounded
  section. Convex sections retain the requested corner radius unless the available
  section is too narrow; clamp the effective radius without changing the saved
  value. Use the same geometry for images and placeholders in grid, mesh, and
  Kaleidoscope rendering, previews, and exports; preserve image transforms.
- The outer border follows the full contour, inside document bounds, at a visually
  uniform width. Gap affects internal sections, not outer-shape roundness. Retain
  linked border/gap behavior and shared color. If a size is too small to display
  the requested width safely, constrain it visibly and explain the effective limit.
  For shaped canvases, cap effective border width at half the shorter dimension;
  retain the requested width for later enlargement and show a contextual note.
- Use the same shape/border geometry for screen rendering, export, and hit testing.
  Image pixels, placeholders, guides, and selection/crop outlines must not leak
  outside the mask. Clipped separator handles must remain reachable through an
  editor-only affordance without modifying the saved geometry.
  Use subtle dashed on-canvas guides for divider portions outside the silhouette;
  hover/tap reveals existing handles, never hidden image selection. These explicit
  editor-only affordances are the exception to guide masking, and are excluded
  from exports. Canvas Tab reaches the handles; Page Up/Down selects other clipped
  dividers. Do not expose a technical Clipped dividers settings section.
- Show transparent outside-mask regions against a checkerboard, not exported UI
  background. Persist outer Shape separately from section corner radius.

**Acceptance:** At 0%, intermediate values, and 100%, verify square, landscape, and
portrait outputs with zero/maximum border and gap, linked/unlinked spacing, mesh
and rectangular layouts. At 100%, contour points satisfy the circle/ellipse
equation within raster antialiasing tolerance; do not accept a CSS-rounded canvas
as an export implementation. Sweeping Shape back and forth changes no image-edit
data or layout coordinates. The mobile collage remains visible during the sweep.

### R-03. Isolated canvas view, gestures, and crop-drift repair

- Introduce one canvas-view transform (pan and scale), independent of document
  dimensions, export resolution, image transforms, and history. Zoom is anchored
  to the pointer/pinch midpoint, clamped to finite documented limits, and pannable.
- Provide visible zoom level, Zoom in/out, and **Fit** controls; no essential view
  navigation may require a gesture. Fit considers open panes and available space.
  View movement does not dirty the document, create undo entries, or affect export.
- Present workspace zoom as a vertical rail in a reserved preview gutter, or a
  horizontal bottom-right rail on portrait phones and short landscape screens, above editing outlines. The percentage is a keyboard-accessible
  Fit button, not a read-only indicator beside a second Fit button. Use the same
  percentage/Fit action in View; announce both zoom level and action.
- The rail toggles immersive mode, hiding persistent header and status controls and
  filling the available workspace without distortion. Allow contextual editing and
  view navigation; retain the previous view and restore it on exit. Request browser
  fullscreen when possible, but keep the mode usable if unavailable or denied.
  Exiting owned browser fullscreen exits immersive mode; do not exit fullscreen
  initiated elsewhere. Cover may exceed the normal zoom limit for extreme ratios.
- An always-available Edit/View switch on the rail defaults to Edit. In View mode,
  canvas dragging, pinch, wheel, and arrow keys navigate the workspace instead of
  editing images or separators, including during Crop and Kaleidoscope framing.
  Suppress touch-hold swap and two-finger Undo in View mode. Switching back resumes
  existing editing; an active Crop is not committed or discarded. The selected
  mode survives immersive transitions and does not enter project data or history.
- Keyboard shortcuts `I` and `V` toggle immersive mode and Edit/View mode,
  respectively, using the same actions as the rail controls.
- In Edit mode, a vertical three-finger artwork drag adjusts Collage border and
  gap together or Kaleidoscope segments within their control limits. Give live
  feedback and group each gesture into one undo step; cancel restores its values.
  Do not start it during Crop or View mode, and do not interfere with two-finger Undo.
- In Collage, with no Crop active, pinch/wheel in the workspace changes only the canvas view.
  With Crop active, gesture ownership follows decision 8, including touches inside
  the collage but outside the selected section: those still target the active
  cropped image. Kaleidoscope framing is always available on the artwork.
  A shaped collage's transparent corners count as workspace.
- Decide ownership once when a gesture begins (the initial two-touch midpoint for
  Collage pinch, the first touch for Kaleidoscope framing, and pointer position for
  wheel). Crossing the silhouette later must not
  switch targets mid-gesture. Gestures starting on panel controls remain controls.
- Existing one-finger crop pan and two-finger crop twist remain image transforms;
  workspace pan does not swap images or move separators. Resolve pinch versus
  two-finger-tap Undo, hold-to-swap, resize, and separator drag explicitly so one
  sequence never triggers two actions. Handle pointer cancellation/capture loss.
- Keep the canvas view usable while Crop is active; zooming/panning the view from
  outside the collage must not auto-commit or cancel Crop.
- Use one document-to-workspace-to-screen coordinate contract for canvas pixels,
  crop/resize outlines, separator/swap handles, selection, and input hit testing.
  Recompute on view changes, pane layout, scrolling, orientation, browser viewport
  changes, and device-pixel-ratio changes. Do not patch crop drift with magic offsets.
- Limit native gesture suppression to the interactive workspace where necessary;
  do not apply `user-scalable=no` or disable zoom across the page.

**Acceptance:** First capture the reported crop-drift reproduction in a real browser.
Test image zoom inside the collage and canvas-view zoom outside it with Crop active,
then repeat without Crop. Verify overlay alignment within 1 CSS px after settling,
and hit-test correspondence at multiple view scales, browser zoom levels, and DPRs.
Include a moved/off-center canvas, scrolling panels, orientation changes, and
native Safari pinch/trackpad behavior. Header/control bounding boxes do not scale
under in-app zoom. Export and image-edit data remain unchanged by view-only zoom.

### R-04. One slider definition and default reset

- All existing/future sliders use one shared definition/initializer for label,
  min/max/step/default, units, value formatting, accessibility, reset, and gesture
  lifecycle. Keep property-specific model mutation in its owning editor; do not
  create a new general UI framework or duplicate range controls for mobile.
- Double-click (mouse) or double-tap (touch) a slider's thumb/track/value area to
  restore its declared application default, not its loaded/opening value.
  Ignore drags, multi-touch, and cancelled input when detecting the gesture.
- Make reset discoverable with a labelled reset affordance next to the value,
  keyboard activation, and concise help. Double-tap is an accelerator, never the
  only way. Standard range keyboard behavior remains intact.
- Reset follows the same validation, linking/scope, preview, output formatting,
  and model notification path as a normal edit. A document-property reset is one
  undoable operation; two preceding taps must not leave incidental history entries.
  Resetting view/download options must not add document-history entries.
- Centralize Collage defaults: border/gap 15 px, section corners 0 px, image zoom
  100%, image rotation 0 degrees, brightness/contrast/saturation/hue/sharpness 0, opacity 100%,
  and new outer Shape 0%. JPEG quality is fixed at 100%, without a slider.
  Define Kaleidoscope defaults in the
  same registry as explicit mode-specific defaults when its controls are introduced.

**Acceptance:** Test mouse and touch reset, the explicit reset button, keyboard
operation, linked border/gap, global colors, and dynamically opened
panes. A slow drag, fast drag, or two-finger touch never resets. Desktop/mobile
renderings share definitions and correct units; handlers are not attached twice.

### R-05. Unified Open, drop, and clipboard routing

- Use one primary **Open** button on the landing page and one editor Open action.
  Its file picker accepts supported images or one `.kollageen` project. The existing
  file extension remains `.kollageen`; this is not a format rename.
- Route picker, drop, and clipboard files through the same classification/validation
  policy on landing and editor. One project opens the saved mode; images start a
  collage on landing; in the editor, offer **Add to current collage** or
  **Create new collage**, with Cancel and the selected image count.
- Remove standalone Add/Add images from the landing actions, editor header, and
  drawer; Open is the only general file-picker command. Retain targeted
  empty-section import and selected-image Replace, which must not unexpectedly
  append images or replace the entire project.
- Open goes directly to the combined native picker, without an extra image/project
  choice or submenu. Use helper text such as "Images or .kollageen project" and
  explain the image add/new choice and project replacement. Use direct action
  cards labeled **Add to current collage** and **Create new collage**, not an
  ambiguous OK or a pre-picker submenu. Describe preservation versus replacement.
- Add keeps images, edits and canvas settings, using existing layout extension.
  Create new uses only the selected images, default canvas settings, a count-based
  layout and fresh Undo/Redo/recovery document identity. Warn that it replaces the
  current work and local copy; recommend downloading the old project first.
  Decode the complete batch before changing either document or recovery.
  If the combined count exceeds 20, disable Add with a reason while leaving
  Create new available for selected batches of up to 20.
- Reject multiple projects and mixed project/image batches with a clear message,
  without partial import. Report unsupported/unreadable files and image-count
  overflow; do not silently discard them. Validate before replacing existing work.
- Keep existing add/replace/layout confirmation safeguards and preserve the current
  document on cancellation/failure. Guard concurrent reads and stale async results.
  Project validation/loading uses a non-dialog status and blocks competing actions.
  Do not flash a confirmation dialog while loading or when opening into an empty
  document. Show replacement confirmation only after validation, when current
  images would be replaced, and keep it open until the user chooses.
- Native Ctrl/Cmd+V and browser Paste use files supplied by the user-initiated paste
  event. Accept pasted images or one `.kollageen` file, including clipboard image
  blobs without filenames. Do not fetch clipboard paths/URLs or interpret arbitrary
  clipboard text/JSON/HTML as a project.
- Paste matches drop confirmation exactly: image input on an empty landing page
  starts a document; images in the editor offer the same add/new decision, and
  project/source replacement uses the same safeguards as drop. Show the proposed
  count/action before mutation; cancellation leaves both work and recovery intact.
- Do not hijack text paste in editable fields or read the clipboard on startup,
  focus, timers, or document restore. Ignore unrelated clipboard content outside
  editable fields; an explicitly requested Paste with no supported files gets a
  useful message. One paste event must not import both a file and its duplicate
  HTML/text/alternative MIME representation.
- Do not show a separate **Paste** button on landing or in the editor drawer.
  Keep native Ctrl/Cmd+V and browser Paste handling, Open's direct native picker,
  and drag-and-drop without requesting programmatic clipboard-read permission.
- Browser/OS support for copied files and clipboard APIs varies, especially for
  `.kollageen`, mobile, and `file://`. Support actual file payloads when delivered;
  never promise access to clipboard content the browser does not expose. If native
  Paste cannot supply supported files, users can use Open or drop instead.
  Do not require HTTPS, a local server, or a package for clipboard support;
  native import paths remain usable offline.
- In the dedicated Kaleidoscope path, importing images requires exactly one source;
  a batch does not silently select the first image. Open a valid project in its
  saved mode regardless of the currently chosen entry path.

**Acceptance:** Picker/drop/paste parity for images, project, mixed batch, multiple
projects, unsupported data, cancelled input, corrupt project, and decode failure.
Test uppercase extensions and browsers with missing/generic file MIME types.
Keep the 20-image collage import limit and actionable mobile file-picker behavior.
No independent Add menu/header action remains; Replace and empty-section import
still target their intended image/section. Test native paste, the optional button,
unnamed image blobs, duplicate clipboard representations, text-field paste,
permission denial, blocked dialogs/concurrent import, and image-count overflow.
Record real browser/OS clipboard-file delivery on desktop/mobile and `file://`;
distinguish unavailable platform data from a routing bug. When a project file is
delivered, validate and open it exactly as a dropped project.

### R-06. Unified Save and shaped export

- Replace separate top-level Save/Export with one prominent **Save** action/pane,
  containing three dedicated format buttons: **Project (.kollageen)**, **PNG**
  and **JPG**, with JPG selected by default when opening Save.
  Explain that image downloads cannot restore editable structure.
- Share filename handling and show actual output dimensions. Prefill the filename
  field with the complete suggested name, including local date/time (milliseconds)
  and extension. Refresh automatic suggestions when opening Save, not when starting
  a download. Keep custom names editable, without silently appending timestamps.
  Format changes update the extension visibly; downloads use the exact field value.
  Direct project-save shortcuts generate/update that same field before downloading.
  Report invalid filenames rather than silently sanitizing them. Selecting a format
  updates the preview and one explicit Download button; it never starts a download.
- For image downloads offer Screen (1920 px), Large screen (3840 px), Print
  (4960 px), and Editing size. The pixel values specify the longest edge;
  show the resulting dimensions and explain that source quality limits detail.
  Resolution selection does not modify the project or its history.
- Encode JPEG at fixed 100% quality. Do not display a quality slider, percentage,
  or separate JPEG background picker.
- PNG preserves transparency outside the shaped silhouette. JPEG composites onto
  the current border/gap color, or white when Transparent is selected, including
  other transparent pixels. The crossed Transparent option is available in Canvas,
  persists as `borderColor: "transparent"` in projects and recovery, and is undoable.
  Collage grid/mesh and Kaleidoscope rendering must leave borders, gaps and rounded
  corners transparent, without painting an opaque backing or retaining old frames.
  Show an
  accurate result preview; warn that JPEG cannot retain transparency.
- Render at the selected resolution from original sources with matching masks/borders and no editor chrome,
  regardless of view zoom, pan, open pane, selection, or preview resolution.
- Preserve shortcut utility: Ctrl/Cmd+S downloads an editable project directly;
  Ctrl/Cmd+E opens JPG in the same Save pane; Ctrl/Cmd+O uses unified
  Open. These shortcuts do not create separate competing UI workflows.
- Report download preparation failures explicitly and retain the document. Describe
  a browser download as started, not proof the file was saved to the device.
- Keep device-local recovery controls in View > Automatic recovery, outside Save,
  with clear browser-scoped explanations, checkpoint details and Forget local copy
  per R-12. Neither
  automatic preservation nor a download-started message implies the other occurred.

**Acceptance:** Reopen project downloads; inspect PNG alpha and JPEG matte pixels,
exact dimensions, maximum JPEG quality, default format and timestamped filenames.
Compare previews/exports at different
view scales. Neither format includes crop/grid/separator/selection overlays.

### R-07. Live apply, consistent menus, and professional icons

- Remove Adjust Done and the separate confirmation behavior of unified Canvas.
  Changes render immediately; Close, outside dismissal, and Escape retain valid
  changes. Do not retain hidden rollback snapshots for these auto-apply panes.
  Escape during an active pointer manipulation cancels that manipulation only.
- Keep Crop Done/Cancel and its rollback, destructive-operation confirmations, and
  explicit Save download actions. Pane dismissal must not inadvertently finish
  Crop during view-only navigation.
- Replace emoji/text-glyph action icons with consistent locally bundled inline SVG,
  including flip vertical/horizontal, rotate, close, theme, and mobile menu actions.
  Reuse one icon vocabulary on desktop and mobile, with text labels/tooltips and
  accessible names. No network icon dependency or decorative emoji as controls.
- Show the keyboard-shortcuts menu/button/reference only in the desktop workspace
  presentation. Hide it in compact portrait and landscape touch presentations and
  gate the `?` reference consistently. Actual keyboard editing shortcuts remain
  usable on devices with attached keyboards; hiding help is not disabling input.
- Follow the canonical navigation/ownership table in section 2. Top-level commands
  are Open, Canvas, Arrangement (Collage only), Save, history, and View. Remove
  generic Settings, independent Add/Export/Resize, and separate editor Theme
  commands; mode-specific tools and selected-image edits stay contextual.
- View groups Zoom, Guides, and Appearance, in that order, without oversized or
  redundant section headings. Show grid retains its labelled switch; Appearance
  uses a compact sun/moon switch without a visible text label, with an accessible
  Dark mode name, keyboard focus indicator, and at least a 44 px touch target.
  Dark mode off means Light; on means Dark. There is no
  System option or ongoing OS synchronization. Light is the initial default;
  existing System preferences resolve once to the OS appearance and persist as an
  explicit Light/Dark choice. The main page and editor share the View menu, including its appearance switch.
- Adjust & transform uses two mutually exclusive **Transform** and **Color**
  tabs on desktop and compact screens, sharing the inspector segmented styling.
  Transform contains zoom, rotation, quarter-turns, and flips.
  Color contains the six color sliders and Applied to all images.
  Put one context-sensitive reset icon beside Close in the pane header, not a
  separate Reset/Reset all row above the tab's controls. Its tooltip and accessible
  name identify transform versus color reset; color reset honors the all-images
  scope. Preserve the existing actions, Undo behavior, and 44 px touch target.
  Per-slider resets remain unchanged. Kaleidoscope reuses the same color-reset
  action beside its Color heading rather than duplicating it.
  Start on Transform and retain the last selected tab for the session, including
  when selecting another image. Switching tabs finishes a pending slider edit,
  keeps all live changes, resets only the pane scroll position, and updates
  selected/tabpanel states and keyboard focus. Do not duplicate the color controls
  used by Kaleidoscope's existing Pattern > Color path or add a Done button.
- Store Grid visibility and Theme locally when browser storage is available and
  retain them across document/mode changes. If storage is unavailable, keep them
  functional in memory and report once that preferences cannot persist; do not
  block editing, request a server, or silently imply they were saved.
- Moving Show grid to View does not change snapping. Preserve the existing
  separator snap behavior and explain that hiding the grid does not turn it off.
  **Reset to grid** remains an Arrangement action, distinct from **Show grid**.

**Acceptance:** No Adjust Done or competing Add/Open/Resize/Settings/Export paths.
Dismissal retains auto-applied edits; Crop Cancel still restores its transform.
Check mobile landscape shortcut visibility, accessibility-tree names, touch targets,
themes, and absence of platform-dependent action glyphs. Verify every setting has
the table's home and scope on desktop/mobile and in both modes. Grid/Theme changes
survive document switches, do not enter Undo or change project/export data, and
work without storage. Appearance has a keyboard-accessible Light/Dark switch.

### R-08. Global color scope

- Add a checkbox labelled exactly **Applied to all images** to Color settings,
  initially unchecked for existing/legacy projects.
- Checking immediately copies the selected image's brightness, contrast, saturation,
  hue, sharpness and opacity to every image instance. Clearly explain that different per-image
  values will be replaced; this entire action is reversible with one Undo.
- While checked, color changes, per-slider resets, and Color Reset apply to every
  image. Transform, crop, flips, image order, and layout never propagate.
- Save the enabled scope and canonical current color values with the project.
  Added/replaced images inherit them; duplicated images remain consistent.
  Unchecking keeps the applied values and restores independent editing.
- Synchronize selected-image controls, previews, history, and restored projects.
  Do not apply a second global rendering filter on top of already-copied values.
  When no image exists, disable the checkbox with a clear explanation.
- In Kaleidoscope, Color edits its single source, hence every reflected segment.
  Omit the redundant global checkbox there rather than suggesting independent
  segment color edits.

**Acceptance:** Start with distinct colors/transforms on several images; toggle
on, edit/reset, add/replace, save/reopen, Undo/Redo, then toggle off and edit one.
Color values propagate exactly once; transforms and other images' subsequent
independent edits remain intact. Bulk changes occupy one history step.

### R-09. Random arrangement

- Initialize Arrangement from the current document's placed-image count on every
  opening, including after local recovery, project loading and Undo/Redo. Match
  the active preset by normalized geometry, not serialized object-property order;
  refreshing same-count controls must retain the correct selection.
- Lead with equal-width **Random** and **Reset to grid** buttons side by side,
  using matching icons, at least 44 px targets, and a clear gap. The random action
  retains its descriptive accessible name and changes to **Generate again** for
  the last generated layout. Put warnings below the actions and space previews
  separately; keep the general help available to assistive technology without
  a redundant visible introduction or image-count heading.
- Arrangement cards show only a compact preview, layout name, and selected
  checkmark/pressed state, not repeated image counts. Retain the landing gallery's
  count captions. Compact portrait and landscape use a horizontally swipeable,
  scroll-snapping preview strip with a partially visible next card and keyboard
  reachability; reveal the current preset on opening. Desktop retains a spaced
  two-column grid. Empty states remain full width, not narrow preview tiles.
- Add **Random arrangement** and **Generate again** inside Arrangement, not as new
  global toolbar items. Generate geometry for the current number of placed image
  instances; empty placeholders do not count as added images.
- Produce valid, non-overlapping sections covering the document, without omitted
  images or unusable slivers. Reuse the current geometry/constraint model rather
  than introducing an incompatible layout representation.
- Retain source-image identity/order and every image edit; only section geometry
  changes. Reframing follows existing fit rules. Outer shape and Canvas settings
  do not change; each image must retain a visible region inside an active mask.
- Do not cap generation at the preset count of 9 or silently lose instances beyond
  the import cap after break apart. Validate size/count feasibility; if no usable
  result can be generated, report it and keep the previous arrangement.
- Disable with an explanation for zero/one image. Consecutive generations should
  differ when alternatives exist. Bound attempts so failure cannot hang the UI.
- Every generation is one Undo step. Store concrete normalized geometry in history
  and project files so Redo/reopen does not generate a different result.
- Use mask-aware recursive convex polygon partitions, stored as editable meshes.
  Occasionally tilt an internal split by 10-15 degrees from its horizontal or
  vertical axis, measured in document pixels rather than normalized coordinates.
  Each split has a 35% tilt chance until the generation's budget of
  `ceil((n-1)/3)` tilted splits is reached. Never tilt the outer boundary, accumulate
  angles between generations, or add another menu/setting for this variation.
  The shared separator geometry ceiling is 400 sections, not the import
  limit; explain and disable generation above it. At zero/one image explain the
  two-image minimum. Compact views return to the canvas after generation; desktop
  keeps Arrangement open for repeated generation.
- Validate a conservative image footprint inside both its rounded cell and the
  border-inset outer shape. Reuse the renderer's shape path and rounded mesh outline.
  Approximate curved mask arcs with 16 inscribed segments per arc; inset their
  edge planes by the border. Sample each arc of the renderer's gap/border-inset
  rounded mesh outline with eight inscribed segments, then intersect that
  footprint with the mask. This guarantees a usable core rather than counting
  clipped, gapped or rounded-away area.
- At reference Fit scale `s = min(288/width, 240/height)`, let `A` be the conservative
  mask area in document pixels and `n` the image count. Every image core must have
  area at least `max(1, 0.4*A/n)` document pixels, both visible bounding spans at
  least `max(s, min(24, 0.45*sqrt(A*s*s/n)))` CSS px, and bounding aspect ratio at
  most 6:1. Thus even a tiny document needs a one-pixel core area/span per image.
  Reject infeasible dimensions/spacing; try at most 12 candidates, never relax
  these thresholds or commit a partial layout.

**Acceptance:** Test counts 0, 1, 2, 9, 20, and more than 20 created by break apart,
square/wide/tall dimensions, and elliptical masks. Use deterministic random inputs
in tests to check coverage, non-overlap, owner count, visible-region constraints,
regeneration, bounded failure, serialization, and edit preservation.

### R-10. Dedicated Kaleidoscope mode

#### Entry and information architecture

- Offer a compact **Collage / Kaleidoscope** choice at entry, retaining one Open
  call to action. Do not add a competing busy landing-page section or mode tools
  to the standard collage menus.
  Use two illustrated selectable cards: a multi-image composition for Collage
  and a radial pattern for Kaleidoscope, with concise source-count guidance,
  a non-color-only selected indicator, and pressed state for assistive technology.
  Keep both choices visible on narrow screens. Update the headline and import
  guidance for the selected mode and hide irrelevant collage layouts in Kaleidoscope.
  Remove the hero eyebrow and explanatory drag sentence, redundant drop-zone
  slogans, and landing Paste button; native paste continues to work.
- Kaleidoscope starts from exactly one source image. Show a clear mode title and
  meaningful first result immediately. Reopening its project returns to that mode.
  New creations start at 1200 × 1200; reopening retains the document's saved size.
- Provide source replacement and a deliberate return/new-creation action with
  existing unsaved-work safeguards. Do not silently flatten/convert a multi-image
  collage or introduce implicit mode switching during editing.
- Hide Arrangement, merge/split, swap, and section separators. Retain Open,
  Canvas, Save, history, contextual Adjust/Color, and View in their normal homes.
  Open images follows the single-source policy, with explicit replacement
  confirmation when a source already exists; it never silently adds another source.

#### Pattern and editing

- Implement radial repeated wedges from one source, not a grid of unrelated copies.
  Provide a shared, resettable integer segment slider from 2 to 32.
  Initial default: 8 segments, alternate mirroring on, source/output rotation zero,
  source zoom 100%, and source pan centered. Embedded-browser prototype
  measurements are recorded in the roadmap; physical-device performance
  qualification remains a P9 gate.
- Provide independent **Flip source** horizontal and vertical toggles alongside
  alternate wedge mirroring. Each flip affects the single source in every wedge,
  applies before source rotation, defaults off, and remains independent of the
  alternate-mirroring switch. Show clear pressed states and 44 px touch targets.
  Source framing preview, pointer drag and keyboard movement must reflect the
  chosen flips; Reset framing retains them. Each toggle is one Undo step.
  Persist both flags in projects and recovery; older Kaleidoscope documents
  without either flag load with both off without changing their artwork.
- Distinguish **Source rotation** from **Pattern rotation**; provide source pan/zoom,
  mirror on/off, and a source framing control/thumbnail with on-canvas feedback.
  Mirroring off produces rotational repetition without alternating reflections.
- **Twirl** bends and splits the finished pattern: Twirl (-360 to 360 degrees) winds
  the wedges into a spiral that is fixed at the canvas corners; Shift (-100 to 100%
  of a segment) turns each concentric ring relative to the one outside it; Shrink
  (0-100%) turns each ring into a smaller copy of the pattern; Rings (2-12, default 4)
  applies while Shift or Shrink is in use. Defaults leave the artwork unchanged, and
  older documents load with them. Gaps and corners follow the bent wedges and rings.
  Direct source framing stays anchored to the touched wedge and ring.
- Direct source framing is the default artwork interaction. Use a dismissible
  first-use hint and accessible canvas instructions to distinguish it from view
  navigation; use the shared gesture owner and slider definitions.
  Pattern uses equally styled Symmetry/Twirl/Source/Color tabs, with the artwork
  still visible. Color reuses the shared
  adjustment controls rather than opening a separate pane. Source has an undistorted framing preview,
  pointer drag, arrow-key precision, Reset framing and Replace source. Its zoom
  range is 25-400%; source and pattern rotations are independently -180 to 180
  degrees. During pointer manipulation, both rotation sliders snap within 2 degrees
  of multiples of 15 degrees, including 0, ±15, ±30, ±45 and ±90. Slider keyboard
  adjustment and the adjacent editable degree fields allow every whole-degree value;
  invalid entries are reported without changing the document. Exact entry, slider
  drags and resets use normal grouped history. A source drag is one Undo step;
  cancellation restores its starting pan.
  Replacement requires confirmation and retains pattern/framing/colors/Canvas
  settings as one undoable edit.
- On opening a previously saved project or recovery with source zoom from 5% to
  below 25%, clamp it to 25% and notify the user.
- Reuse Crop's drag/pan, wheel/pinch zoom, twist and keyboard panning directly on
  the artwork, without a crop toolbar or overlay. All wedges update live from the
  same source; retain pattern settings,
  flips and reflected wrapping. Lock each gesture, including a wheel burst or
  two-touch gesture, to its initial wedge and account for wedge reflection and
  source flips. A Kaleidoscope pinch starting outside the artwork navigates the view.
  Each completed gesture creates one Undo entry; cancelled gestures restore their
  starting framing, and unfinished previews are excluded from recovery and saved projects.
- Reuse outer Shape, border, shared gap color, and image-section corner controls
  where meaningful: gap separates wedges; corners round wedge boundaries. Defaults
  for a seamless first result are gap 0 and segment corners 0. Keep the existing
  15 px outer border, initially unlinking it from the zero gap in this mode.
  For wedge angle `a = 2*pi/segments` and corner-to-center radius `r`, effective
  gap is capped at `min(width,height)*sin(a/2)/2`, and effective corners at
  `r*sin(a/2)/2`; requested settings remain intact.
- With gap/corners zero, mirrored adjacent wedges meet without visible cracks.
  For odd segment counts, alternate mirroring necessarily leaves one non-mirrored
  join; disclose this beside the mirror control when applicable.
  Avoid double-thick joins and center spikes with nonzero gaps/corners. Ensure all
  output areas are deliberately sampled (for example mirror-wrapping the source),
  not accidental black/transparent holes from source pan/zoom.
- Keep adjustments nondestructive and apply source color consistently to all
  repetitions. Source pixels are stored once; do not embed one image per wedge.
  Apply opacity once to the completed pattern, avoiding darker overlapping seams.
  Source Color hides collage transform and global all-images controls.
- Live preview and full-resolution export share the same pattern parameters and
  geometry. Reduced-resolution interaction is allowed if the settled/exported
  result matches and it does not change saved dimensions.
- All pattern edits, source replacement, and resets participate in history and
  editable project round-tripping.

**Acceptance:** One image produces patterns across the full 2–32 range with correct
alternation and mirror toggle; odd counts disclose their one non-mirrored join.
Source/pattern rotations have distinguishable expected effects.
Check seams, center joins, sampling outside source bounds, square/oval masks,
border/gap/corners, source colors, mobile manipulation, reset, Undo/Redo, project
reopen, and PNG/JPEG exports. Verify only one source image is serialized.

#### Research basis and deliberate scope

Public documentation reviewed on 2026-12-23:

- [GIMP Kaleidoscope](https://docs.gimp.org/3.0/en/gimp-filter-kaleidoscope.html):
  mirror/result rotation, mirror count, center/offset controls, zoom, wrapping,
  and preview establish useful independent pattern dimensions.
- [Davemi Kaleidoscope Image Studio](https://www.davemi.com/tools/kaleidoscope-image):
  quick symmetry presets, live source pan/zoom/rotation, local processing, and
  seamless mirrored wedges demonstrate a focused browser workflow.

The design combines progressive disclosure, direct source framing, quality seams,
and shared editing controls; it does not copy either product's interface or require
their services. Animation, video, arbitrary custom symmetry groups, and a full
pattern-design suite are not part of this release.

### R-11. Persistence, history, reliability, and performance

- Keep all work local. Preserve source images, current collage tools, input limits,
  preset sizes, themes, and both local-file/HTTP entry paths unless explicitly
  superseded above.
- The app must run offline by opening `src/index.html` directly, with no install,
  build, account, API key, required server process, or external runtime dependency.
  Optional static serving for development/distribution is not an application
  backend and must not become necessary for core workflows.
- Use browser-native APIs, repository-local JavaScript/CSS, inline/local SVG, and
  system fonts. No third-party packages/frameworks, CDN assets, remote fonts,
  analytics, telemetry, upload endpoints, or remote processing. Do not add a
  mandatory build toolchain to deliver these changes.
- Network access must not be needed for opening/editing projects, generating
  arrangements/Kaleidoscope patterns, persisting local preferences, or downloading
  projects/images or preserving/resuming the current document. Do not switch to a
  worker/module/loading strategy that breaks direct-file use. Browser test tools
  are development aids, not shipped dependencies.
- Version the extended project schema and validate mode, shape, geometry, scope,
  and pattern parameters. Read existing version 1 projects without artwork changes:
  Collage mode, rectangular outer shape, existing section corners, global scope off.
  Do not reinterpret old kaleidoscope-named layouts as the new mode.
- Preserve legacy artwork, not legacy editor preferences: ignore version 1
  `showGrid` when opening a project, keep the current local Grid preference, and
  omit it from new project files. Theme is likewise never document data.
- New saves use the extended version; old app versions need not read new projects.
  Reject unsupported future versions and malformed data explicitly. Decode and
  validate before replacing the current document; failure retains current work.
- Include all document properties in history and project round-trips. Keep view
  pan/zoom and transient panel state out of document history and project output.
  Reopening starts fitted; the mode and actual creative edits are persistent.
- One document-property slider drag, linked reset, bulk color action, resize drag,
  random generation, or mode-specific edit is one logical Undo step. View/preference
  and download-option changes do not enter document history. Group keyboard
  repeats into sensible editing transactions; preserve the existing 50-state bound.
- Live preview should provide visible feedback within 100 ms of input and sustain
  at least 30 fps during representative continuous edits on the recorded reference
  mobile devices. Establish source dimensions/image counts in the benchmark before
  implementation; report measured results, not a universal device guarantee.
  Coalesce redraws, cache reused source work, and lower preview resolution as needed.
- Check allocation/decode/export failures, show actionable progress/errors for long
  operations, and never reduce saved/export resolution silently.

**Acceptance:** Legacy/new project fixtures, unsupported/corrupt files, failed
allocations/decodes, repeated Undo/Redo, and local-file/HTTP smoke tests pass. Measure
preview latency/frame rate for 20-image collages and representative Kaleidoscope
patterns. Export remains exact at the requested output resolution. With the network
disabled and any development server stopped, open the local HTML and complete
image/project import, editing, Random arrangement, Kaleidoscope, preferences, and
both project/image downloads. No external resource requests or new third-party
dependency/build requirements are introduced. Project loading/Undo never overrides
local Grid/Theme preferences.

### R-12. Automatic local preservation and resume

#### Scope and user experience

- Preserve one current editable document automatically, enabled by default, using
  only browser-local storage. Include original source images, mode, dimensions,
  shape, arrangement/mesh geometry, image transforms/colors, global color scope,
  and Kaleidoscope source/pattern data. This is not a flattened preview.
- Checkpoint completed document transactions promptly, including confirmed
  imports/replacements, auto-applied controls, Crop Done, Undo, and Redo.
  Coalesce rapid writes without delaying live feedback; do not rely on page-close
  or `beforeunload` handlers as the only save opportunity.
- Preserve the last completed state during a drag or unfinished Crop. Never
  checkpoint temporary Crop mutations, even if an earlier queued save finishes
  while Crop is active. Crop Cancel leaves the committed recovery state unchanged.
- Reload/later startup automatically validates, decodes, and resumes the latest
  complete local document, with a quiet "Restored on this device" notice. Resume
  into the saved mode, fitted, with empty Undo/Redo history and no active Crop,
  selection, or open pane. Grid/Theme remain independent local preferences.
- Keep the most recent document after navigating home or downloading a project.
  Replace the recovery slot only after successful creation/import of another
  document and its required confirmations. Initial untouched blank startup state,
  failed/cancelled imports, or stale async work must not erase the previous copy.
  A deliberately created empty layout or committed removal of all images is
  legitimate document state, not permission to resurrect an older collage.
- Display an accessible state such as **Updating recovery copy**, **Latest edits
  saved for recovery in this browser**, or **Latest edits could not be saved for
  recovery**, with last successful checkpoint details available in
  View > Automatic recovery. Claim preservation only after the storage transaction commits.
  During pending/failed writes, do not imply that the latest changes will survive.
- Explain that storage belongs to this browser/profile and app location, not the
  account/device generally. Clearing browser data, private browsing, eviction,
  changing the file location/origin, or storage restrictions can remove access.
  Recommend `.kollageen` downloads for portable, durable backups.
- Provide **Forget local copy** in View > Automatic recovery with confirmation, without deleting the
  in-memory document, downloaded files, or Grid/Theme preferences. After forgetting,
  do not immediately recreate the copy on a timer; resume preservation on the next
  completed document edit and make that behavior explicit.

#### Storage and failure contract

- Use asynchronous browser-native storage suitable for source images, such as
  IndexedDB, without an external storage library. Do not repeatedly put large
  embedded-image JSON snapshots into synchronous `localStorage`; keep that for
  small preferences and reading the legacy recovery format.
- Store source data without reducing quality and keep recovery versioned with the
  document validation/migration contract. Prefer reusing stored immutable source
  data over rewriting every image on a slider edit. All new document fields must
  participate in both project round-tripping and recovery.
- Replace checkpoints atomically: a crash, quota failure, interrupted write, or
  failed decode must leave the last complete usable snapshot intact. Serialize
  writes or use revision checks so older pending writes cannot win over newer
  edits or another document. Never silently truncate/drop images to make room.
- Coordinate multiple tabs/windows so one cannot silently overwrite a different
  tab's newer document. Report a competing recovery writer and require deliberate
  takeover before replacing its snapshot; keep current in-memory work intact.
- Serialize startup resume with user imports/new-document actions. A late restore
  must not replace newly opened/created work. Do not overwrite storage with a
  partially decoded or unsupported document.
- On denied/unavailable storage, quota exhaustion, or write failure, editing and
  explicit downloads continue. Show an actionable warning and honest preservation
  status; offer retry/download without silently clearing the previous copy.
  Direct-file support must be capability-tested, not replaced with a required server.
- If saved data is corrupt or unsupported, do not loop through automatic retries,
  silently discard it, or open a success-shaped empty document. Offer explicit
  Open/Start new/Forget choices with a clear error; keep the stored copy until
  the user chooses to replace/forget it.
- If only the legacy browser project exists, validate and migrate it into the
  recovery path. Prefer an existing valid new-format checkpoint; retire the
  duplicate legacy restore command only after successful migration. Never delete
  the legacy copy before its replacement commits.
- No automatic `.kollageen` download, write-back to a previously opened file, cloud
  synchronization, or persistent Undo history is introduced. Browser lifecycle
  termination before a checkpoint commits cannot be guaranteed lossless; warn
  about pending changes on navigation where the platform allows, without relying
  on that warning for correctness.

**Acceptance:** Refresh/reopen after completed imports, style/geometry/color edits,
Crop Done, Undo/Redo, and Kaleidoscope changes restores the latest committed editable
result with the original images. Test unfinished Crop/drag exclusion, empty layouts,
home navigation, new/open replacement cancellation/failure, startup import races,
stale writes, competing tabs/takeover, forgotten-copy behavior, legacy migration,
corrupt/future versions, storage denial, quota exhaustion, and interrupted writes.
Verify that a failed checkpoint retains the previous complete copy and reports
that it is older than the current work. Reopened sessions start fitted with no
Undo history; downloads and local preferences remain independent. Run native-storage
checks on recorded supported browsers via both direct-file and optional static
HTTP entry, with networking disabled. Record storage-commit timing and any
browser-imposed durability limits; do not promise permanent or cross-browser storage.

## 4. Recommended follow-ups, not approved release scope

These are recommendations rather than additional implementation commitments:

- Before/after comparison in Color and source/pattern comparison in Kaleidoscope.
- Kaleidoscope **Explore** randomization that changes pattern parameters only, with
  Undo and optional parameter locks; keep it distinct from Random arrangement.
- Recent color swatches and an accessible color-input alternative for mobile.
- Export size/memory estimates and cancellable preparation for large documents.

The included Fit controls, explicit slider resets, grouped Undo, checkerboard/matte
preview, and source framing already belong to the approved requirements above.
Do not treat these as optional polish.

## 5. Out of scope

Cloud sync/collaboration, accounts, remote image processing, automatic file
downloads/write-back, additional color filters, text/stickers, video/animation
export, export scaling/DPI controls, a persistent thumbnail sidebar, and replacing
the application framework remain out of scope unless separately agreed. A backend,
required local server, remote assets/services, and external application dependencies
are prohibited by the local-only delivery constraint, not optional follow-up improvements.
