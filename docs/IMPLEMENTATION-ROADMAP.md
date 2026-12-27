# Implementation roadmap

Planning baseline: 2026-12-23. Scope and acceptance criteria are defined in
[requirements](./REQUIREMENTS.md). Product choices were confirmed before this plan
was written. **P0 evidence, P1 shared sliders/history, and the P2 preview-first
pane/View foundation, P3 canvas navigation, P4 Canvas/Shape, and P5 unified file workflows
are available for testing.** Native-device qualification, the original
crop-drift reproduction, and later product features remain outstanding.

## Current foundation

The existing local editor already supports image import/replace/remove/swap,
count-matched layouts, mesh/custom separators, merge/split, crop/transforms/colors,
canvas sizing/style, a 50-state history, version 1 imports/version 2 `.kollageen` downloads, PNG/JPEG
downloads, themes, and responsive controls. These capabilities are to be preserved.

Important constraints: 20-image imports (break apart may create more instances),
custom dimensions up to 8192 px per side and 16,777,216 pixels total, potentially
lower browser limits, currently no automatic save, and no package manifest/build pipeline.
P5a adds device-local preservation/resume, not automatic downloads or file write-back.
The interface was redesigned in P10; see that section for its current state.
Do not apply the custom-size cap retroactively to existing larger print presets.
Delivery remains standalone and dependency-free: direct-file use must work offline,
with no backend, required local server, external packages/CDNs/fonts, telemetry,
or mandatory build step. An optional static development server changes none of
these constraints.

## Sequence and dependencies

The displayed order is the recommended delivery sequence. Dependencies identify
actual prerequisites; independent work need not wait solely because it appears
later. Each phase includes its own tests and affected documentation updates.

| Phase | Deliverable | Depends on | Requirements | Status |
| --- | --- | --- | --- | --- |
| P0 | Reproducible baseline, mobile interaction specifications, fixtures | None | R-01, R-03, R-11 | Evidence/specification recorded; native-device checks pending |
| P1 | Shared sliders, edit transactions, extensible project contract | P0 | R-04, R-07, R-11 | Implemented/testable; physical touch qualification pending |
| P2 | Preview-first shell, canonical menus/View preferences, pane lifecycle | P1 | R-01, R-07, R-11 | Implemented/testable; native keyboard, safe-area and assistive-technology qualification pending |
| P3 | Canvas-view transforms, gesture ownership, crop-drift repair | P2 | R-03 | Navigation implemented/testable; original native drift reproduction and qualification pending |
| P4 | Unified Canvas, true outer shape, conforming border/rendering | P3 | R-02, R-04, R-11 | Implemented/testable; full cross-device qualification remains open |
| P5 | Unified Open/drop/paste and Save, transparent/matte image output | P4 | R-05, R-06, R-07, R-11 | Implemented/testable; native clipboard-file delivery and cross-device qualification remain open |
| P5a | Automatic local checkpoints, resume, and recovery status | P5 | R-12, R-06, R-11 | Implemented/testable; native-device, quota and lifecycle qualification remain open |
| P6 | Persistent all-images color scope | P5a | R-08, R-11, R-12 | Implemented/testable; native-device qualification remains open |
| P7 | Random arrangement geometry and recovery integration | P5a | R-09, R-11, R-12 | Implemented/testable; native-device qualification remains open |
| P8 | Dedicated single-source Kaleidoscope path and renderer | P6 | R-10, R-11, R-12 | Implemented/testable; physical-device and Safari qualification remain open |
| P10 | UI redesign: start page, dock and trays, photo tools, dialogs, motion | P8 | R-01 through R-10 (presentation) | Implemented/testable; editor checks in Safari and Firefox, physical devices and assistive technology remain open |
| P9 | Cross-device regression, accessibility, performance, documentation | P7, P8, P10 | R-01 through R-12 | Pending |

### P0. Establish the baseline and interaction specification

1. Run existing Node tests and smoke-test both direct-file and local HTTP entry.
   Save representative version 1 fixtures, including custom/mesh geometry,
   existing kaleidoscope-named layouts, empty sections, and independent image edits.
2. Reproduce the reported crop-frame drift; record exact gesture, browser,
   device/DPR, browser zoom, view position, scroll, and overlay bounds. Separate
   native browser zoom, image zoom, and future canvas-view zoom in the evidence.
3. Audit every existing mobile path in portrait and landscape. Include low-height
   screens, file pickers, action-dock discoverability, separator/resize handles,
   confirmations, panel scrolling, and on-screen numeric keyboards.
4. Specify compact portrait and landscape/touch workspace presentations. Define
   when shortcuts help is desktop-only without treating a wide phone as desktop.
   Specify bottom-sheet/side-panel proportions and retained preview visibility.
   Use the requirements' ownership table: Open/Save file actions, Canvas/Arrangement
   composition, View workspace preferences, and contextual image/mode edits.
5. Record a gesture ownership/state table for Crop, view pan/zoom, two-finger Undo,
   hold-to-swap, separators, resize, and source framing. A pinch inside the collage
   while Crop is active targets the cropped image; outside it targets the view.
   Ownership locks for the gesture and uses the initial pinch midpoint in Collage;
   Kaleidoscope source framing uses its first touch to retain the selected wedge.
6. Record reference mobile devices/browser versions and benchmark datasets for
   <=100 ms preview feedback and >=30 fps interaction targets. Keep performance
   evidence device-specific; include a 20-image collage and large source image.
7. Record the repository-local asset/dependency baseline and an offline direct-file
   smoke path with no development server running. Include preference-storage denial.
8. Record native Paste file delivery and explicit clipboard-read capabilities on
   the target browser/OS matrix, including copied `.kollageen` files, mobile, and
   `file://`. Test native asynchronous project storage separately from preference
   storage; document denied/quota/private-mode limits without requiring a server.

**Gate:** Reproduction or an explicit unresolved reproduction record, baseline test
results, device matrix, gesture table, and mobile pane specification exist. A
non-reproduced drift report is not marked fixed and remains a P3 release blocker.

#### Recorded P0 evidence

- Before source changes, `node --test --test-reporter=spec tests/*.test.js`
  on Node v25.3.0 ran 118 tests: 109 passed, 9 failed. Baseline failures:
  duplicate arrangement-reset notification; Home confirmation's incomplete fake
  canvas; storage-denial and layout-selection tests' incomplete fake window;
  export pane's missing fake filename; asynchronous history test's single-microtask
  wait; two obsolete reset-grid navigation tests; missing Adjust Done tooltip.
  These are not new failures introduced by P1.
- Four portable version 1 fixtures are in `tests/fixtures/`: rectangular with
  empty slots and independent edits, custom regions, mesh faces, and the legacy
  `caleidoscope_4` layout. Their tiny embedded PNGs test compatibility, not speed.
- Available browser: embedded Chromium 150.0.7871.250 / Electron 43.8.13 on macOS,
  DPR 2, using direct `file://` entry and optional static HTTP. This is not native
  Safari or a physical mobile browser.
- Viewports checked: 320 x 568, 390 x 844, 844 x 390, 1024 x 768, 1440 x 900.
  No horizontal page overflow was observed. Existing settings obscure the canvas
  on portrait mobile; 844 x 390 still selects the width-based desktop shell.
  P1 does not repair those P2 presentation issues.
- Crop drift remains **unreproduced/unfixed**: generated 64 x 48 source, one-image
  Full HD collage, 1440 x 900 viewport, DPR 2, default browser zoom, no intentional
  scroll. A synthetic Crop wheel event (`deltaY: -150`) produced a maximum frame/
  inner-cell discrepancy of 0.00390625 CSS px. This does not test native pinch,
  browser zoom, or prove that the reported drift is absent.
- Direct-file preference writes and a temporary IndexedDB write/read probe
  succeeded; probe data was removed. Clipboard read API presence was observed,
  not successful image/project Paste delivery. Native clipboard restrictions,
  storage denial/quota/private browsing, and across-restart durability remain
  explicit P5/P5a/P9 checks.
- Source assets remain local and no application packages/build tools were added.
  Direct-file loading did not request external application resources.

| Browser/device qualification | State |
| --- | --- |
| Embedded Chromium/macOS, file + HTTP | Baseline and P1 checks recorded |
| iPhone/iPad Safari, portrait + landscape | Not available; record actual OS/browser/DPR during qualification |
| Android Chrome, portrait + landscape | Not available; record actual OS/browser/DPR during qualification |
| Native desktop Safari/Firefox/Chrome | Not tested by the embedded-browser checks |
| OS image/project clipboard delivery | Not established by capability detection or VM tests |

#### P0 interaction specification for subsequent phases

| Starting state/gesture | Owner and completion rule |
| --- | --- |
| Crop, pinch/wheel midpoint inside collage silhouette | Active image framing, even over another section; Crop Done/Cancel owns commit |
| Collage Crop outside collage, or Collage without Crop, workspace pinch/wheel | Canvas-view scale/pan only; not document history |
| Gesture over a pane | Native form/scroll interaction; never workspace zoom |
| Two-finger short canvas tap | Collage Undo only if no pinch/movement/tool ownership; never also zoom |
| Image touch hold then drag | Swap controller; movement before hold and a second finger abandon the hold |
| Separator/resize handle drag | Owning geometry tool; no simultaneous swap/view navigation; cancellation restores start |
| Slider drag/keyboard sequence | Shared slider transaction; reset is one action, cancellation has no history entry |
| Kaleidoscope artwork drag/pinch/wheel | Direct source framing; one Undo step per gesture, distinct from pattern rotation and canvas-view transform |

Collage ownership locks at the initial pinch midpoint; Kaleidoscope framing uses
the first touch. Crossing a boundary does not retarget.
Crop silhouettes use rectangular hit-testing until P4 supplies the shaped mask.
Track taps may wait up to 400 ms for a second tap before committing; preview is
immediate. Hold/movement, distant taps, or a second pointer must not trigger reset.

P2 presentation starting targets: portrait controls occupy about 40% of usable
height, expandable to 55% while retaining at least 144 CSS px of unobscured preview.
Short-height/coarse-pointer landscape uses a side pane around 35%-45% of width,
with independently scrolling controls and fixed chrome. Adapt rather than overlap
at smaller safe-area/keyboard bounds; verify handle and primary-action reachability.
Shortcut help requires desktop presentation plus a fine pointer, not width alone.
These are implementation targets, not measurements of the existing full-screen UI.

Performance datasets for later device measurements: one 8000 x 6000 source; twenty
distinct 1600 x 1200 sources; a mesh/custom collage with more than 20 split instances;
and the P8 12-wedge mirrored pattern. Generate labeled gradient/checkerboard sources
locally with Canvas, without downloads. Measure at Full HD and 1080-square output,
record device/browser, input-to-next-visible-frame latency and sustained frame time,
then exercise large print export separately. The <=100 ms / >=30 fps mobile targets
are **not yet measured or certified**.

### P1. Consolidate slider, history, and project foundations

1. Inventory every range input and eliminate duplicate definitions/value formatting.
   Introduce the smallest shared slider definition/initializer fitting the existing
   vanilla JavaScript structure, retaining native accessible range inputs.
2. Centralize defaults, units, labels, explicit reset affordances, and mouse/touch
   double-action reset. Ensure track taps/drags do not create accidental resets or
   duplicate model events. Keep property mutation in existing editor owners.
3. Add transaction boundaries to existing history rather than recording every
   `input` event. A drag, keyboard edit sequence, double-tap reset, or bulk operation
   commits one meaningful state; cancelled interactions do not pollute history.
4. Define the extended project version/validation/migration contract for mode,
   outer shape, color scope, generated geometry, and single-source pattern data.
   Add each field's read/write support with the phase that introduces it; do not
   enable an incompletely supported project format prematurely.
5. Preserve legacy project artwork, validation-first replacement, bounded
   history, and stale-async-operation safeguards. Exclude viewport/panel state
   from the document contract. Move Grid visibility out of document snapshots and
   new project data with P2; legacy `showGrid` must not override local preferences.
6. Define a shared committed-document snapshot contract for project downloads and
   P5a recovery. Exclude unfinished Crop/drag mutations, session history, and view
   state; account for revision ordering and document identity in queued writes.

**Likely touchpoints:** `src/index.html`, `src/js/app.js`, `src/js/transform.js`,
`src/js/canvas.js`, and existing slider CSS.

**Gate:** Focused reset/transaction tests pass for mouse, touch, keyboard, linked
spacing, cancellation, and existing project round-trips. All current sliders use
the same definition path before new controls are added.

#### P1 delivery and verification

- `src/js/sliders.js` owns all ten native ranges' limits/defaults/units, formatting,
  accessible Reset buttons and double-action recognition. `src/css/sliders.css`
  replaces duplicate range styling in base/components/editor stylesheets.
- Slider drags, keyboard repeats, linked resets and the four-property color Reset
  produce one history entry. Escape, pointer cancellation, lost capture, blur and
  multi-touch interruption restore the transaction's original values, including
  linked settings and image pan collateral. JPEG quality is not document history.
  Transform changes outside Crop now notify history; explicit Crop/Resize previews
  commit only when their owning edit completes.
- Committed snapshots are detached document data. During slider/Crop/Resize/
  separator/swap previews they expose the last completed state, not the preview.
  Project downloads use this boundary; no automatic recovery writer is introduced.
  Failed history decode restores the history stacks and reports the error.
- Focused validation: 18 tests passed, including gesture/controller tests in
  `tests/sliders.test.js`, history/cancellation/bulk Reset tests and four version 1
  save/reopen fixtures in `tests/local-entry.test.js`, and transform notification
  coverage in `tests/image-transform.test.js`. Transaction starts and committed
  snapshots also remain correct after the legacy pane-cancellation behavior.
- Full regression: 132 tests, 124 passed, 8 failures from the baseline list.
  The async-history test now awaits the returned restoration promise and passes.
  The fake window now supports the new shared blur listener; two older incomplete
  canvas fixtures still fail later at their missing `getCollageData` method.
  No unrelated baseline failure is hidden or marked fixed.
- Embedded-browser checks: all ten ranges initialize once; desktop drag previews
  do not enter history and Undo restores both linked widths. Double-click reset
  and queued Chromium touch-emulation double-tap reset each create one Undo entry.
  Keyboard Escape cancels a slider without closing its panel; bulk color Reset
  is reversible in one step and brightness no longer displays a `px` unit.
  At all five baseline viewports controls stay within width; portrait mobile range
  hit regions and explicit Reset buttons are 44 CSS px high (Reset at least 44
  wide). The coarse-pointer media rule also requests 44 px range hit regions.
  Native Safari/physical-device reset behavior remains a qualification gate.
- Optional HTTP entry was checked with fresh script requests (the embedded browser
  initially retained baseline JavaScript in its cache). After stopping the helper
  server and explicitly blocking HTTP(S) requests in the browser, direct-file entry,
  opening the mesh fixture, editing its border and reading its committed snapshot
  succeeded with all ten Reset buttons and no external resource requests.

#### Project and checkpoint contract staged by P1

P1 retained version 1. P4 now reads versions 1/2 and writes **version 2**, accepting
only fields whose validation, rendering and round-trip behavior are implemented.
The eventual extended document uses explicit mode, outer-shape roundness, color
scope/canonical tuple, normalized arrangement geometry, and single-source pattern
parameters. Introduce fields only in their owning phases; preserve v1 artwork,
including the old kaleidoscope layouts as ordinary Collage layouts.

Extended fields (under the envelope's `collage`; introduced in their owning phases):

| Field | Validation and legacy migration |
| --- | --- |
| `mode` | Version 2 requires `collage` or `kaleidoscope`; v1 becomes `collage`. Legacy raw recovery snapshots without a mode become `collage`. Other values are rejected. |
| `settings.outerRoundness` | Implemented in P4: finite 0-100 percentage required in v2; v1 becomes 0. Dimensions remain independent. |
| `colorScope` | `allImages` boolean plus `values` brightness/contrast/saturation (-100 to 100), hue (-180 to 180), and sharpness/opacity (0 to 100). Older documents default missing hue and sharpness to zero. Version 1 defaults to off/neutral without overwriting per-image edits. |
| `layout` | Existing validated normalized custom/mesh geometry in Collage; generated arrangements store actual geometry. Kaleidoscope derives wedges and does not reuse legacy layout IDs as mode switches. |
| `kaleidoscope` | Thirteen mode-only fields: integer `segments` 2-32; booleans `mirror`, `flipX`, `flipY`; `rotation` and `sourceRotation` in [-180,180] degrees; `sourceZoom` in [25,400] percent; `panX`/`panY` in [-1,1]; `twirl` in [-360,360] degrees; `ringShift` in [-100,100] and `ringShrink` in [0,100] percent; integer `rings` 2-12. Previously saved 5%-under-25% zooms load at 25% with a notification. Patterns lacking both flip flags load with both off, and patterns lacking all four twirl fields load untwirled; partial groups, unknown or invalid fields are rejected. Exactly one source in `images`, neutral legacy image transforms, `grid_1x1` backing layout, global color scope off. Per-source colors remain editable. |

P2 removes Grid from document/history and ignores legacy `showGrid`; P4 adds
shape; P6 adds color scope; P7 adds generated geometry; P8 adds the single-source
mode. P6 now accepts and validates `colorScope`; absent scope in older files defaults
to off/neutral without overwriting per-image edits. Active scope requires matching
per-image values. P8 accepts `kaleidoscope` only with its validated single-source
mode; ordinary Collage documents reject pattern fields.
Later phases must extend validation/rendering/
serialization together before accepting those fields. Unsupported future versions
and invalid values fail before replacing current work.

P5a must consume the same committed snapshot boundary and attach document identity,
schema version and monotonically ordered revisions to its storage records, not
artwork or history arrays. Use atomic ordered writes, explicit cross-tab takeover,
and identity/revision checks on completion; stale saves/restores cannot win after
Open/New/Home. Checkpoint sources remain lossless, and session selection, panels,
view transforms, history and unfinished Crop are never recovery data. Those storage
identities, ordering and takeover mechanisms are specified here, **not implemented
by the P1 snapshot helper**.

### P2. Build the preview-first mobile shell and pane lifecycle

1. Replace full-screen editing forms with portrait bottom-sheet and short-height
   landscape side-panel layouts. Keep editor chrome and the live collage visible;
   form content scrolls independently.
2. Consolidate the existing Adjust/Resize canvas-preview ownership logic into a
   common pane contract. Keep a single interactive canvas surface and stable
   overlay positioning; do not create divergent mobile copies of the renderer.
3. Make pane transitions, focus return, orientation changes, safe-area padding,
   keyboard avoidance, and modal/non-modal semantics consistent.
4. Remove Adjust Done and its pane-dismissal rollback. Close/outside/Escape keep
   auto-applied values. Preserve Crop Done/Cancel and destructive confirmations.
   Migrate Canvas/Resize dismissal when they are unified in P4.
5. Replace remaining action glyphs with consistent local SVG icons, including
   vertical/horizontal flip. Gate shortcuts help to desktop presentation while
   retaining actual keyboard editing on attached keyboards.
6. Establish the canonical command groups on desktop/mobile without adding a
   generic Settings menu. Add the compact View utility with Zoom, Guides, and
   Appearance sections; P3 supplies the new Zoom/Fit implementation. Keep history
   directly reachable and selected-image edits contextual.
7. Move Show grid from Canvas to View and out of project/history state. Persist it
   as a local browser preference, initially off. Ignore legacy project `showGrid`
   without changing artwork or separator snapping. Do not conflate Show grid with
   Arrangement's Reset to grid.
8. Use a labelled Light/Dark switch in View, with no System option. Reuse that
   Appearance control on landing without unrelated view settings. Keep View compact:
   one small header and matching switch rows, not nested oversized section titles.
   Retain preferences
   across project/mode changes; support in-memory operation with an explicit
   one-time persistence warning when storage is denied.
9. Keep View lightweight and non-destructive to active Crop/edits. Bind any compact
   workspace Zoom/Fit affordances to the same state/actions, not duplicated settings.
   Keep conditional legacy browser restore in a recovery notice until P5a replaces
   it with automatic resume, not a permanent competing navigation item.
10. Remove superseded responsive declarations in affected rules rather than adding
   another conflicting override layer. Preserve themes, focus, and reduced motion.

**Likely touchpoints:** `src/css/editor.css`, `src/css/components.css`,
`src/css/layout.css`, `src/index.html`, `src/js/app.js`, `src/js/resize.js`.

**Gate:** Live preview and active controls remain visible/reachable at every R-01
viewport. No accidental Escape rollback, incorrect inert canvas, landscape-phone
shortcut menu, keyboard trap, or unintended page overflow. Grid/Theme have one
consistent home, no project/history effects, and storage-denied coverage; Light/Dark
uses an accessible switch. View does not implicitly finish Crop.

**P2 delivery evidence (2026-12-23):**

- Canvas, Adjust, Resize, Arrangement, and Export share preview-first positioning,
  independent control scrolling, and non-modal semantics. The canvas remains in
  its original workspace parent; the pane-specific preview containers/reparenting
  are removed. Portrait sheets use 40% of the available viewport height;
  short landscape uses a side pane. Visual-viewport resize updates the workspace
  height, and overlay frames are repositioned when pane layout changes.
- Adjust has no Done/dismissal rollback. Browser checks of Close, Escape, and
  outside-click retained a keyboard slider edit, produced one Undo step, and
  restored the prior value with Undo. Crop/Resize retain Done/Cancel.
- Initial P2 View owned Guides and System/Light/Dark Appearance (superseded by the
  UX follow-up below). It remains reachable beside
  Undo/Redo in compact headers, and opening/dismissing it does not finish Crop or
  Resize, including invalid pending resize input. Outside dismissal consumes the
  gesture rather than acting on the underlying canvas. Modal handoff restores
  focus to a visible View button.
- Grid is initially off, browser-local, absent from history/project output, and
  ignored in legacy files. Initially both Appearance selects stayed synchronized; System
  follows OS changes and explicit Light/Dark choices take precedence. Storage
  denial preserves in-memory operation with the existing one-time warning.
- Canvas is a composition command rather than a generic Preferences setting.
  Transform/close actions use local SVGs. Shortcut-help affordances are hidden in
  compact/coarse-pointer presentation. Legacy restore is a dismissible notice.
  Separate Resize and Open/Add/Save/Export paths deliberately remain until P4/P5;
  View's functional Zoom/Fit section follows in P3, not placeholder buttons.
- Chromium direct-file checks covered all five panes at 320 x 568, 390 x 844,
  844 x 390, 1024 x 768, and 1440 x 900: 25 pane/viewport combinations, all with
  unobscured preview, reachable scrolling controls, no horizontal document
  overflow, and the same canvas parent. The smallest measured preview height was
  153 CSS px; visible header actions also stayed inside the viewport. Active Resize
  survived portrait/landscape rotation with matching canvas/frame bounds and
  unchanged dimensions. Keyboard focus could leave Adjust without a trap.
  Preferences survived reload/project import without changing project
  settings. With HTTP(S) explicitly blocked, fixture opening/editing required no
  network requests or server.
- Focused P2 regression selection: **12 tests passed**. Full Node suite:
  **136 tests, 130 passed, 6 pre-existing failures**. Remaining failures concern
  reset-arrangement notification count, incomplete initialization/Home test fakes,
  and obsolete reset-grid navigation tests. The old tooltip failure disappears
  with Adjust Done; the export fake now supplies a native-like empty input value.
  No dependency or build tooling was added.

**P2 UX follow-up (2026-12-23):** Per user feedback, replaced both appearance
selects with synchronized native Light/Dark switches, removed System and ongoing
OS following, and compacted View into a small header and two consistent switch
rows without a Guides heading. Shared switch styling includes keyboard focus and
reduced-motion handling. Light is the default; legacy System preferences resolve
once and are saved as Light/Dark. No tests or browser checks were run for this
follow-up, as requested; the evidence above describes the preceding P2 revision.

**Landing/navigation refinement (2026-12-23):** Removed the hero eyebrow, drag
sentence, redundant drop-zone slogans, and landing Paste button; native paste and
the capability-gated editor Paste remain. Illustrated Collage/Kaleidoscope cards
use a selection check, pressed state, concise source guidance, and mode-aware
headlines. The editor logo replaces separate Back navigation and keeps existing
confirmation/cancel-focus safeguards, including at 320 px. Open uses a plain
folder; header View is icon-only. Landing and View share an accessible, label-free
sun/moon switch and the existing local preference.

Subsequent menu cleanup removes the remaining editor Paste button and its button
binding/styles as well. Native Ctrl/Cmd+V and browser Paste imports are unchanged;
Open and Save remain the only project-file buttons.

Compact-tab refinement gives Canvas and Kaleidoscope one shared segmented-control
style: a recessed rounded track, softly raised selected surface, and separate
close target, without the previous blue underline. Browser checks covered light
and dark appearance, 44 px tab heights, narrow-screen fit, keyboard selection,
reduced-motion handling, and hidden tabs on desktop. No tab behavior was changed.

**Adjust tab follow-up:** Adjust & transform now separates Transform and Color
on both desktop and mobile, reusing the segmented inspector styling and Canvas
tab keyboard-navigation binding. Each tab retains its own reset and controls;
tab changes finish pending slider edits without resetting artwork, and the last
tab stays selected when reopening or selecting another image. Kaleidoscope still
uses the original shared color controls in Pattern. Focused regression assertions
were updated; execution was declined, so this follow-up is not runtime-verified.

Reset placement follow-up removes the extra Reset/Reset all content rows. One
44 px icon position beside Close exposes the active tab's original reset button;
color-reset tooltip/accessible text follows the all-images scope. The same color
reset button moves with the shared controls into Kaleidoscope's Color heading.
Per-slider resets and reset/history handlers are unchanged. Runtime verification
has not been performed for this follow-up.

Arrangement refinement groups Random and Reset to grid in a spaced two-button
toolbar above the presets. Removed visible intro/count repetition; preset cards
use a compact name and selected checkmark. Compact layouts use a swipeable,
scroll-snapping strip that reveals the current preset on opening, while desktop
keeps a two-column grid and landing retains count captions. Empty-state messages
remain full width. Regression expectations were updated; no runtime validation
was performed for this follow-up.

Verification: four focused navigation/mode/appearance tests passed, with JavaScript
syntax and whitespace checks. An isolated local-file browser page checked both
modes at 320 x 740, 812 x 375, and 1440 x 900 without horizontal overflow, synchronized
appearance, and mouse/keyboard logo confirmation with preserved work on cancellation.
No page errors occurred; shared user tabs and stored recovery were not modified.
The broader storage-initialization test still has an incomplete canvas fake
(`getCollageData` is missing); it was not expanded or repaired in this UI change.

**Remaining qualification:** Native iOS Safari/Android Chrome, actual software
keyboards/browser chrome, notches/safe areas, screen readers, and physical touch
are not certified by Chromium viewport emulation. P3 still owns isolated zoom and
the reported crop-zoom drift; the broader R-01/R-07 targets are not yet complete.

### P3. Isolate canvas zoom and repair crop alignment

1. Introduce a document-independent canvas-view scale/pan model, inverse coordinate
   mapping, zoom limits, midpoint anchoring, and visible Zoom/Fit controls.
   Keep header/panes outside the transformed surface. Complete View's Zoom section
   and bind compact workspace controls to those same actions/state.
2. Route wheel/pinch using the P0 ownership table and shaped-hit-test contract.
   Before P4, rectangular bounds implement that contract; P4 supplies the mask.
   Preserve selected-image zoom inside the collage during Crop and view zoom
   outside it, without auto-committing Crop.
3. Distinguish short two-finger Undo from pinch, hold/swap from pan, and handle
   drags from navigation. Support cancellation/capture loss and Safari native
   gesture events without processing the same gesture twice.
4. Migrate crop/resize frames, separator handles/connectors, swap outlines, edit
   triggers, and pointer hit testing to the shared coordinate contract.
   Reposition after pan/zoom, pane/layout changes, scroll, rotation, and DPR changes.
5. Resolve the reproduced crop drift at its coordinate/viewport source. Do not
   claim completion based only on unit tests or ordinary desktop image zoom.

**Likely touchpoints:** `src/js/canvas.js`, `src/js/transform.js`,
`src/js/resize.js`, `src/js/separators.js`, `src/js/swap.js`, `src/css/editor.css`.

**Gate:** R-03 browser regressions pass, including <=1 CSS px settled overlay
misalignment. In-app zoom never scales chrome or changes export/document data;
browser zoom remains usable outside the workspace.

### P4. Unify Canvas settings and implement shape-aware rendering

**Current Canvas interaction (supersedes the form layouts described below):**
Desktop exposes Size, Border, Gap, and Shape together in a grouped inspector,
without tab switching. Compact screens retain the approved always-visible tool
strip beside Close, with labelled panels and keyboard arrow/Home/End navigation.
Mobile uses a content-sized dock; its measured height reserves preview space.
Compact landscape uses a tabbed side pane. Presentation and accessible roles adapt
on viewport changes. Number/select/color fields share 44 px height, 16 px medium
values and labels above; slider readouts use subordinate 13 px badges. Reset
buttons have visible borders/surfaces and interaction states. Switch rows use
12 px horizontal padding and lighter labels. Compact resize handles appear only
in Size; desktop keeps them available. The selected compact tool survives reopening;
opening Canvas no longer focuses a numeric field and summons the mobile keyboard.

Prior adaptive-inspector browser check: at 1440 x 900 all four groups were visible without
tabs or vertical overflow; slider badges were 13 px, Reset had a visible border
and restored Gap to 15 px, and switch padding was 12 px. At 390 x 844 the Gap tab
alone was shown without overflow. Only syntax/whitespace checks were run otherwise.

Focused checks: three affected lifecycle/history regressions pass. A mobile
browser flow found no vertical overflow in any of the four tool panels at
390 x 844; Size fields matched at 44 px/16 px/500, live dimensions and keyboard
tab navigation worked. A settled desktop check confirmed the inspector and
preview do not overlap. No full suite or device matrix was run.

**Delivered first slice:** One Canvas entry/pane replaces the separate Resize
path. It retains presets/orientation and one live dimension form with aspect
lock and direct handles. Removed duplicate fields, Apply size, and Done.
Close/outside/Escape keep valid edits; a cancelled handle drag restores only its
own starting settings. Size edits use history transactions, while style sliders
retain their shared history behavior. The compact header has no eyebrow or
introductory paragraph. Eleven focused resize/lifecycle/history regressions pass.
One mobile-browser flow confirmed live dimensions, aspect lock, Escape retention,
and one-step Undo. No broad suite or device matrix was run for this slice.

**Canvas UX follow-up:** Width/Height now lead the pane, with a keyboard-accessible
lock/unlock icon between them. Removed the duplicate read-only dimensions and
size introduction. One native preset dropdown replaces the card grid; a
Swap width and height button replaces separate orientation controls and retains
named presets, including print sizes. Swap is disabled for squares. A single
mobile-browser flow checked locked/unlocked edits, swap, and preset selection;
only syntax/whitespace checks were run otherwise.

**Preview/controls follow-up:** Editing-pane headers now use a compact title and
44 px close target. Removed Canvas's live-apply footer and redundant border
description. Portrait sheets take a smaller share of the available workspace;
controls keep independent scrolling, 44 px slider interaction height, and more
row spacing. Removed the unnecessary 72% desktop shrink during Canvas editing.
A vertical zoom rail occupies a reserved gutter and stacks above editing
outlines; its percentage is the Fit button, also in View. Seven focused zoom
regressions passed. A targeted browser flow at 768 x 830 and 1440 x 900 confirmed
45 px bordered headers, 44 px slider areas, percentage-to-Fit, and 32 px clearance
between the fitted canvas and zoom rail. No full suite/device matrix was run.

**Delivered Shape:** A shared 0%-100% outer-shape control interpolates elliptical
corner radii to a true ellipse, independent of Image corners. Square remains
available through the Size preset picker. Canvas rendering/export share
the mask and clipped inset stroke; hit testing uses the same elliptical geometry.
Grid/selection and crop outlines are clipped, as are separator snap guides.
Checkerboard transparency is editor-only. Dashed on-canvas divider guides expose
existing handles outside the mask without changing layout coordinates or entering
image exports. Canvas Tab opens these handles; Page Up/Down changes dividers.
Shape contains only the silhouette slider and Image corners: the redundant Make
square button and technical Clipped dividers dropdown were removed. Very small shaped
canvases visibly cap effective border width while retaining the requested setting.
New downloads use v2 with explicit Collage mode/outer roundness; v1 migration
preserves rectangular artwork and edits. PNG retains alpha; shaped JPEG exports
use a white matte now, with configurable matte and Save consolidation left to P5.

**Outer-slice corner follow-up:** Grid, mesh, and Kaleidoscope now intersect the
visible section with the border-inset silhouette before applying Image corners.
Convex outlines use inset-and-expand circular joins so sampled outer curves do not
shrink the requested radius; narrow sections clamp to a fitting radius. Image
transforms and the saved corner setting remain unchanged. Added focused regression
cases for circular joins, ellipse/intermediate-shape clamping, and placeholders.
Test execution was declined; browser validation remains pending.

Cleanup verification: 18 focused divider/navigation tests passed. One compact
browser flow confirmed only two Shape sliders remain, both removed controls are
absent, and clicking a dashed divider outside the silhouette opens its handles
without panning or changing geometry. Syntax/whitespace checks passed.

Initial Shape verification (before the two-control cleanup): 28 selected shape/project/crop/separator/lifecycle tests
passed, plus syntax/whitespace checks. A direct-file browser flow checked ellipse
contour alpha, normal-direction border samples, unchanged image/layout data during
a shape sweep, exact-size PNG alpha/JPEG white output, mesh clipped-divider access,
Square and shape Reset/Undo. The 390 x 844 Shape panel retained a visible preview
without content overflow, including the contextual divider picker. Follow-up
checked crop masking and a 1 x 3 canvas's 0.5 px effective-border notice.
No full suite or device matrix was run; native-device/performance and the complete
R-02 release qualification remain open.

1. Replace separate Settings and Resize menus/panes with one Canvas entry containing
   size presets, dimensions, aspect lock, direct handles, Shape, border/gap,
   and Image corners. Grid and Theme stay in View, not Canvas. Remove duplicate
   fields and old action routes.
2. Apply valid edits immediately; unify Close/outside/Escape behavior with Adjust.
   Keep incomplete dimension text local until valid; retain explicit inline errors
   and safe canvas-allocation rollback.
3. Add the independent normalized Shape slider; reuse the Square size preset. Interpolate
   sharp rectangle to true ellipse without modifying source/layout/edit data.
   Preserve legacy section-corner behavior as Image corners.
4. Share outer mask and inset border geometry between rendering, hit testing, and
   export. Keep the border inside bounds with consistent visible thickness.
   Retain internal gap/color/link controls and handle extreme size/width constraints.
5. Clip artwork and guides appropriately, expose checkerboard transparency, and
   keep clipped geometry controls reachable via editor-only affordances.
6. Extend schema/history with outer Shape. Verify default rectangular migration and
   round-trips before allowing new shaped project downloads.

**Likely touchpoints:** `src/index.html`, `src/js/app.js`, `src/js/canvas.js`,
`src/js/resize.js`, `src/js/separators.js`, canvas/pane CSS.

**Gate:** Circle/ellipse contour, unchanged image data during Shape sweeps,
shape-conforming border, masked hit testing, legacy defaults, and mobile live
preview pass R-02 tests. A capsule or CSS-only rounded display is not sufficient.

### P5. Consolidate file workflows and shaped exports

**Delivered:** One Open picker on landing/editor replaces general Add/Open-project
routes and their separate inputs. Picker/drop/native file-bearing Paste share
classification, count limits and confirmations. Images start a landing document
or offer explicit Add to current collage / Create new collage action cards in
the editor; projects decode/
validate before replacement confirmation. Mixed/multiple-project, unsupported and
overflow batches do not partially import. Image batches decode before atomic
layout/image commit, with one change notification and stale-result guards.
Missing/generic image MIME types are normalized from supported extensions without
re-encoding source bytes. The classifier has a single-source policy for the later
Kaleidoscope entry path, which remains unexposed.

Native Paste ignores text fields and never interprets paths/URLs/text as projects.
Capability-gated secondary Paste buttons read only on user activation, choose one
image representation per clipboard item, and accept a project only if an actual
named file is exposed. Permission/unsupported-data failures explain native Paste,
Open and drop alternatives. No server, dependency or automatic clipboard polling
was added.

One Save pane now offers Project / PNG / JPG format buttons, with JPG selected
by default, sharing a timestamped filename and dimensions. Selecting a format
previews it; one explicit Download button starts the download. JPEG uses fixed
maximum quality with no percentage/slider. Image preview and full-resolution JPEG
output use the same compositing helper and the border/gap background color (white
when the crossed Transparent option is selected), with
no separate background picker; PNG preserves alpha. Editor
overlays are excluded. Ctrl/Cmd+S downloads a project directly, O uses unified Open,
and E opens JPG in Save. Download messages say started, not saved. Compact Save
uses a measured content-sized dock with constrained scrolling and a visible canvas.

**Open image follow-up delivered:** The shared picker/drop/paste decision shows
the selected count, preservation/replacement explanations and Cancel. Add retains
current edits/settings and existing layout extension. Create new decodes the whole
batch before atomically applying only the selected images with default canvas
settings, a count-based layout and fresh history/recovery identity. Its warning
explains replacement of both current work and local recovery. At the combined
20-image limit only Add is disabled; a valid new-collage batch remains available.
Ten focused Node checks passed. A direct-file 390 x 844 browser check confirmed
readable action cards without horizontal overflow, adding without replacement,
and creating a one-image document with reset shape, empty history, new recovery
identity and the correct preserved image count.

**Focused evidence:** Import/clipboard/project/export tests cover batch rejection,
confirmation/cancellation, failure rollback, stale reads, permission denial,
alternate-format deduplication and v1/v2 project compatibility. Direct-file browser
checks confirmed no old Add/Export menu routes, project/PNG/JPEG selection, matching
green JPEG preview/export pixels at 1920 x 1080, shared filename handling, generic-
MIME pasted-image cancellation/addition, and a 390 x 844 Save pane without horizontal
overflow or overlap with the workspace preview. Synthetic file-bearing clipboard
events were exercised; real OS clipboard-file delivery, native mobile behavior and
the complete P5 gate below still need release qualification. No full suite or
device matrix was run. Local preservation/status/Forget local copy remain P5a.

1. Implement one picker/drop/paste classifier shared by landing/editor Open. Support
   multiple images or one `.kollageen` file, reject mixed/multiple-project batches,
   and report invalid inputs without partial replacement.
2. Remove standalone Add/Add images from landing/header/drawer and route general
   imports exclusively through Open's combined native picker; no extra type-choice
   menu. Retain targeted Replace/empty-cell import. Add concise file-type and
   add/new/project-replacement helper text and precise confirmation labels. Preserve
   image-count limits, layout preservation, and concurrent-load safeguards.
   Keep project-loading feedback separate from replacement confirmation: validate
   with a loading status and blocked competing actions, then show a stable
   confirmation only when replacing existing images. Empty-document opens do not
   flash a dialog.
   Prepare the single-source import policy for Kaleidoscope without exposing it yet.
3. Replace separate Save/Export with one Save pane: editable project or PNG/JPEG
   image, selected through three buttons with JPG as default. Reuse common filename,
   dimensions, preview, and download preparation. Show the complete suggested name,
   including date/time, milliseconds and extension, in the filename field before
   download. Preserve custom edits and update extensions visibly; never append a
   hidden suffix. Direct project saves use the same filename preparation.
4. Add transparent outside-mask PNG and fixed-maximum-quality JPEG using border/gap
   color for its background, or white when Transparent is selected. Preserve real
   alpha for grid/mesh and Kaleidoscope borders/gaps and round-trip the crossed
   Canvas option through project/history/recovery. Clear reused render buffers
   before transparent rendering. Do not expose quality or background controls.
   Preview actual compositing and exclude every editor overlay from full-resolution
   export independently of canvas-view zoom.
5. Route Ctrl/Cmd+O to unified Open, S to direct project download, and E to JPG
   within Save. Remove old duplicate menu handlers, not just their visible labels.
6. Verify extended-schema downloads and version 1 imports; report unsupported
   versions and allocation/decode/download failures without discarding work.
7. Handle native user-initiated paste events and capability-gated secondary Paste
   near import help. Preserve text-field paste, deduplicate alternate clipboard
   representations, accept unnamed image blobs, and never poll/read automatically.
   Accept `.kollageen` only when actual file data is exposed; do not import paths,
   URLs, or arbitrary clipboard text as projects.
8. Route clipboard files through the existing drop confirmations, mode/count
   policy, and async safeguards. Explicit clipboard-button denial/unsupported data
   gets a useful error/fallback, never partial mutation or a required server.

**Likely touchpoints:** `src/index.html`, `src/js/app.js`, `src/js/canvas.js`,
file/Save pane CSS and `tests/local-entry.test.js`.

**Gate:** R-05/R-06 picker/drop/paste matrix, project round-trip, exact export dimensions,
PNG alpha, JPEG matte, cancellation, and failure cases pass on mobile and desktop.
There is no standalone Add or second Open path; targeted image/section import
still works. Menu labels and pane ownership match the requirements table.
Native/button Paste and confirmation/cancellation tests pass for delivered files,
with platform-specific unavailable clipboard-file access documented honestly.

### P5a. Preserve and automatically resume the current document locally

**Delivered:** Native IndexedDB stores one versioned editable recovery slot,
revision/owner metadata, and reusable original sources. Metadata, new/removed
sources and checkpoint replacement commit in one transaction. Completed edit
snapshots are captured at the history boundary and coalesced for 200 ms; writes
are serialized and retain only the latest pending revision. Initialization,
intermediate project application and unfinished Crop/drag/slider previews do not
become checkpoints. Confirmed imports and deliberate empty layouts start recovery;
home retains the previous completed document instead of saving its blank reset.

Startup validates and decodes before resuming fitted, without active selections,
panes or Undo/Redo. An interaction epoch prevents a late restore from replacing
newly opened/created work. Native Web Locks coordinate writers when available,
backed by atomic IndexedDB owner/revision checks. Without Web Locks, conservative
persisted ownership still requires explicit takeover; an interrupted session may
leave ownership requiring confirmation. Taking over never closes another tab or
discards its in-memory work.

View > Automatic recovery has a plain-language explanation, recovery status,
last-complete-copy time, retry and confirmed Forget. Save contains only portable
download choices. Errors expose Open/Start new/Forget where applicable; corrupt
new records do not fall back to legacy data. Forget waits for outstanding writes,
atomically removes the checkpoint/sources, and resumes only on the next completed
edit. Legacy data is validated/migrated only in the absence of a new-format record
or tombstone, and removed only after successful replacement (cleanup denial is
reported). Pending changes request a browser navigation warning. No automatic
downloads, file write-back, backend or dependency was added.

**Focused evidence:** 22 selected Node tests passed, with JavaScript syntax and
whitespace checks clean. Coverage includes committed snapshots versus later previews,
coalesced/in-flight writes, failure retention/retry, Undo/Redo, startup import races,
legacy retirement, confirmed takeover, page-cache ownership rechecks and Forget
(including in-flight writes).
Native direct-file Chromium checks verified refresh identity/source fidelity,
empty history/selection, original-source deduplication/reuse, atomic rollback after
an interrupted transaction, competing-writer rejection/takeover, future-format
rejection, owner fallback without Web Locks, home retention, empty layouts,
forget/next-edit resumption, and a compact Save pane without preview overlap or
horizontal overflow. Native Safari/mobile, actual quota exhaustion, OS termination,
storage eviction and the complete R-12 gate below remain unqualified; no full
suite or device matrix was run.

1. Implement browser-native asynchronous checkpoint storage suitable for original
   images, using the P1 committed-document contract and project validation/versioning.
   Keep one current document; reuse stored source data rather than repeatedly
   writing embedded-image JSON to `localStorage`.
2. Queue atomic, revision-ordered checkpoints after completed document transactions,
   including confirmed imports, Crop Done, Undo, and Redo. Coalesce rapid edits
   without blocking preview. Exclude temporary Crop/drag state and history/view
   state; capture the intended committed revision, not a later mutable live model.
3. Resume the latest valid complete checkpoint automatically on refresh/later load.
   Start fitted in its saved mode with empty Undo/Redo, no active pane/selection,
   and independent local preferences. Show a quiet restored notice.
4. Coordinate startup resume, user imports/new documents, and concurrent tabs.
   Prevent late restores, stale writes, and failed/cancelled replacements from
   clobbering work. Require deliberate takeover of another tab's recovery writer.
5. Add clear browser-scoped recovery status with last-success details in
   View > Automatic recovery. Preserve the prior complete snapshot on failure;
   never claim durability before the transaction commits.
6. Add confirmed Forget local copy in View > Automatic recovery without deleting current work,
   downloads, or preferences. Resume checkpointing only after the next completed
   edit; home navigation/download alone must not forget the current document.
7. Handle unavailable/denied storage, quota exhaustion, interrupted writes,
   corrupt/unsupported saved data, and retry/download/explicit-new flows visibly.
   Test direct-file storage capability; no required server or storage library.
8. Migrate a legacy browser project only when no new-format checkpoint exists.
   A corrupt/unsupported new record uses the explicit recovery-error flow, not
   silent fallback to an older legacy project. Keep the old copy until its
   replacement commits, then remove the competing legacy restore workflow.
9. Document browser/profile/origin/location scope, eviction/private-mode limits,
   pending-write loss windows, and portable `.kollageen` backups. Persistence is
   automatic on-device recovery, not a guarantee of permanent storage or file save.

**Likely touchpoints:** `src/js/app.js`, committed-document serialization in
`src/js/canvas.js`, transaction completion in transform/resize editors, one small
native-storage module if needed, and View recovery-status markup.

**Gate:** R-12 refresh/reopen, edit coverage, source fidelity, cancellation,
unfinished-Crop exclusion, stale-write/startup/tab races, migration, quota/denial,
atomic failure, forget/retry, and offline direct-file tests pass. No dependencies
or automatic file downloads are introduced. A false preserved status or silent
loss of the previous complete snapshot blocks release.

### P6. Add all-images color scope

**Delivered:** The shared Color section has the exact Applied to all images
switch and a concise replacement/Undo explanation. Enabling copies the selected
absolute tuple in one history step. Color input, per-slider reset and full Color
Reset share scope-aware model updates; bulk Reset renders once. No transform,
geometry, source or renderer filter is propagated. Disabling retains applied
values. Empty-document scope is disabled with an explanation.

Added and replaced images inherit canonical values (including zero opacity);
fresh collages reset scope to independent. Project snapshots and automatic
checkpoints include scope/values. Undo/Redo and cancelled slider transactions
restore both image colors and canonical metadata. Version 1 and earlier version 2
documents default to independent colors. Invalid ranges, missing values and
active-scope/image mismatches are rejected before document replacement.

**Focused evidence:** 12 selected Node checks passed, with syntax/whitespace checks
clean. They cover mixed colors, unchanged transforms, grouped Reset/Undo/Redo,
cancelled bulk sliders, independent editing after scope-off, add/replace inheritance
(including zero opacity), project validation/round-trip, legacy fixtures and
recovery metadata. A direct-file 390 x 844 browser check confirmed the live
checkbox copy, a 48 px scope target without horizontal overflow, inherited values
on a third image, and refresh restoring scope/canonical values and all three image
colors with empty Undo history. Native-device qualification remains in P9.

1. Add the exact **Applied to all images** checkbox in Color, with a concise
   explanation that enabling replaces differing values and Undo can restore them.
2. Copy the selected absolute color tuple immediately and route subsequent color
   input/resets through one scope-aware path. Never propagate transforms.
3. Apply the saved global values to new/replaced images. Unchecking retains values;
   disabled scope with no images is explained.
4. Persist scope/canonical values, synchronize selected controls, and group bulk
   edits as one history transaction. Avoid double-applying rendering filters.
5. Reserve the simplified single-source Color presentation for P8.
6. Include global scope and canonical values in P5a checkpoints; verify refresh
   after a bulk color transaction retains both without persisting Undo history.

**Gate:** R-08 mixed-values, reset, add/replace, save/reopen, Undo/Redo, and scope-off
independent-edit tests pass; transforms remain byte-for-byte unchanged.

### P7. Generate random arrangements

**Delivered**

- Added Random arrangement / Generate again within Arrangement, with 44 px
  targets, zero/one-image explanations, compact auto-dismissal and no new toolbar
  item. No-preset counts still expose Random.
- Corrected active-preset initialization for normalized/saved mesh geometry:
  object-property order no longer affects selection. Focused recovery checks
  cover restored counts 2/5/20 and refreshing both same-count and changed-count
  controls from the current document.
- Added mask-aware convex partitioning in the existing normalized mesh
  geometry. It preserves all image instances/order/edits and Canvas settings,
  supports counts beyond 20 within the shared 400-section separator limit, and
  enforces R-09's conservative visible-core area/span/sliver thresholds.
- Added occasional 10-15 degree internal diagonals, limited to
  `ceil((imageCount-1)/3)` splits. Angles respect document aspect ratio and the
  outer boundary stays fixed. Visibility checks sample the renderer's actual
  inset/rounded mesh path; no new setting, rendering dependency or file format
  is introduced. Existing rectangular random layouts remain readable.
  Eight focused checks pass, including angle/budget bounds, unchanged perimeter,
  visible area, continuing section editing and persistence. A direct-file mobile
  browser check confirms a controlled 11-degree divider, native Canvas containment
  of sampled rounded footprints, one Undo step and exact project/recovery geometry.
- Generation is bounded to 12 candidates and retains the old layout on
  infeasibility or render failure. One history transaction stores exact geometry;
  Redo, project reopening and local recovery do not rerandomize.
- Focused checks cover 0/1/2/9/20/21/40 images, square/wide/tall and elliptical
  masks, coverage/non-overlap, numeric visibility thresholds, bounded failures,
  render rollback, image preservation and continuing section editing. Direct-file
  Chromium at 390 x 844 confirms the 44 px action/no horizontal overflow, changed
  geometry on regeneration, compact dismissal, exact project/refresh restoration
  and empty history after recovery. Physical-device qualification remains P9 work.
- Eight focused P7/compatibility checks pass. An additional existing Reset-to-grid
  test still reports duplicate change notifications (two instead of one); that
  pre-existing behavior is unchanged by P7.

**Implementation sequence (completed)**

1. Add Random arrangement/Generate again to Arrangement using the existing
   normalized geometry model and seeded/deterministic test inputs.
2. Generate exactly one valid owned section per placed image instance, including
   counts beyond presets/import limits. Keep geometry bounded, non-overlapping,
   fully covering, and visibly usable under the current outer mask.
3. Define measurable minimum visible-region/sliver constraints from P0's mobile
   workspace specification. Validate every generated candidate, bound attempts,
   and fail with a clear message while retaining the current layout.
4. Preserve image identity/order and all edits; handle zero/one image explicitly.
   Keep image shuffle out of this feature.
5. Store concrete generated geometry for deterministic Redo/project reopen, one
   Undo transaction per generation. Ensure existing separator editing and later
   add/remove/merge/split still work on the result.
6. Integrate with P5a recovery; refresh must restore the generated
   geometry, not run the random generator again.

**Likely touchpoints:** `src/js/layouts.js`, `src/js/separator-geometry.js`,
`src/js/app.js`, `src/js/canvas.js`, Arrangement markup.

**Gate:** R-09 count/shape matrix, geometry invariants, bounded failure, persistence,
and nondestructive edits pass. Repeated clicks generate alternatives where feasible.

### P8. Deliver dedicated Kaleidoscope mode

**Delivered:** Native Canvas 2D radial rendering with one source, reflected source
wrapping, seam gutters, cached source processing and a full-resolution pattern
buffer. Entry defaults to eight mirrored segments on a 2000-square canvas, border
15 px and gap/corners zero, unlinked. A shared segment slider supports integer
counts 2-32; loaded projects retain their dimensions. Odd mirrored counts disclose
the single join that cannot alternate. Symmetry/Source/Color tabs keep compact
controls focused, while desktop shows all groups. Explicit source framing has precision
keys, grouped drag/cancellation, shared slider resets and confirmed undoable
replacement. Source Color, Canvas, View, Save, history and local recovery reuse
the normal editor paths. Unrelated collage actions are hidden in this mode.

**Focused evidence (2026-12-23):**

- Mode/parameter validation, single-source project round-trip, source replacement,
  exact history/recovery and cancellation pass the focused Node regressions.
- Native direct-file Chromium 150 checks: 4/6/8/12/16-way mirrored/rotational
  samples differed by at most one channel value. A solid source with 16 segments,
  50% source zoom, 37-degree source rotation, 19-degree pattern rotation and
  extreme pan had zero contaminated pixels across the 512-square output.
  At 50% opacity, all pixels of a separate 256-square solid-source check matched
  the expected single compositing over the gap color, including center joins.
- Five settled offscreen draws per case, 512-square source, rotated/panned at 50%
  zoom: median 2.0-2.2 ms at 1080-square and 3.3-4.5 ms at 2048-square across
  4/8/12/16 segments; worst sampled draw 10.4 ms. This supports a conservative
  original 16-segment ceiling in this embedded desktop browser, not device qualification.
- The expanded 3-32 range was checked on the same embedded browser: 3/4/7/16/31/32
  segments with mirroring on/off had zero contaminated pixels in a 512-square
  solid-source test with rotated and extreme source framing. Five settled draws
  at 32 segments had medians of 3.7 ms at 1080-square and 6.2 ms at 2048-square
  (maximum 7.3 ms and 10.2 ms respectively); this is not physical-device evidence.
  Compact Color shares the Pattern tablist, retains a visible preview and uses the
  existing color/history controls. Keyboard tab navigation, slider endpoints,
  reset, project serialization and color Undo/Redo were checked.
- Pattern/source rotation pointer drags snap within 2 degrees of multiples of 15;
  adjacent editable degree fields and unsnapped slider arrows preserve single-degree
  precision, including near snap points. Both paths use the shared history and
  reset behavior; invalid exact entries are reported and leave artwork unchanged.
- Independent horizontal/vertical source flips apply to every wedge, alongside
  alternate mirroring. Both flags round-trip and are undoable; older seven-field
  patterns migrate with flips off. Native gradient tests confirmed each reflected
  source axis and rotated/flipped pointer framing; compact buttons stay 44 px high.
- Before adding Crop source, fresh creation used 1080-square; compact 390 × 844
  Symmetry and Source views required no internal scrolling, with a visible artwork
  preview and 44 px tabs.
  At 844 × 390, artwork and the side pane did not overlap. Desktop exposed both
  groups without tabs. Real pointer framing produced one Undo step and exact
  Undo/Redo; rotated-source thumbnail pixels followed the drag exactly, cancellation
  restored the starting pan, and main-canvas view geometry stayed unchanged.
  Refresh restored source, parameters and settings with empty history.
- Through the existing image-export method, circle-masked 1080-square PNG retained
  alpha 0 at the corner; JPEG used the requested matte `[16,32,48,255]`. Both
  retained exact dimensions.
- The previous explicit Kaleidoscope Crop implementation reused Crop's transaction
  and viewport routing. Its historical evidence follows; direct always-on framing
  now supersedes the toolbar and Done/Cancel workflow.
  Source pan/zoom/rotation are mapped through the gesture's locked wedge, source
  flips and reflected wrapping; the backing image transforms remain neutral.
  Focused Node tests cover wedge crossings, flips, wheel anchoring, cancellation
  and ownership. Embedded browser checks cover source entry, live dragging,
  committed snapshots, Done/Undo and double-click/Cancel. A flipped, mirrored
  wedge retained its sampled source pixel after dragging; synthetic two-touch
  zoom/twist locked to the first wedge. Portrait and landscape previews stayed
  visible, and the Crop frame tracked view zoom within 0.01 CSS px. Physical touch
  and Safari qualification remain open.
- Direct Kaleidoscope framing now starts on the artwork without an overlay or
  toolbar, with per-gesture Undo and a dismissible first-use tip. Canvas-view
  controls and outside-artwork navigation remain available. Focused Node and
  embedded-browser checks cover batching, pinch/twist, Undo and cancellation;
  physical touch and Safari qualification remain open.
- Source zoom now starts at 25%; older 5%-under-25% projects open at 25% with
  notification. A cached reflected repeat tile and frame-batched interaction
  reduce redundant drawing. In one embedded Chromium probe at 1080-square,
  32 segments and 25% zoom, median settled rendering fell from 9.4 ms to 4.7 ms
  over five draws. Twelve gradient/flip/segment comparisons differed by at most
  two channel values. These measurements do not certify physical-device performance.

**Still open for P9:** Physical-device/Safari touch, assistive technology and
representative high-resolution/memory qualification. Broader local-entry checks
also expose existing mock/menu-contract failures outside the focused mode tests;
these include Home/editor-initialization mocks, old Add/Reset action expectations,
and the asynchronous history-controls mock. The release regression gate is not yet
green. Do not equate this implementation status with release approval.

1. Prototype the radial renderer against the P0 devices before finalizing segment
   limits. Record preview performance and settled/export quality. Use existing
   Canvas 2D unless measurements demonstrate a need for a narrowly scoped alternative;
   any alternative must remain browser-native, dependency-free, and direct-file
   compatible. Do not introduce a rendering framework.
2. Add the compact Collage/Kaleidoscope entry choice and exactly-one-image import
   path. Keep a single Open CTA; saved projects choose their own mode.
3. Introduce mode-aware document validation/history/rendering with one stored
   source image and explicit pattern parameters. Keep old kaleidoscope-named
   collage layouts unchanged; never auto-convert or flatten existing collages.
4. Implement a 2-32 integer segment slider, default eight mirrored segments,
   source pan/zoom/rotation, separate pattern rotation, and mirroring off.
   Integrate shared slider defaults/reset and explicit source-framing interaction.
5. Reuse Canvas size/shape/border/gap/corners, View, contextual Adjust/Color, Save, and
   history. Start with gap/corners zero and border 15 px, unlinked, for seamless
   wedges. Hide irrelevant arrangement/swap/merge/split and global-color scope UI.
6. Address antialiasing seams, center joins, source-boundary sampling, nonzero gaps,
   rounded wedges, and square/elliptical masks. Ensure preview/export parameter
   parity and no unexpected holes when panning/zooming the source.
7. Enable editable mode round-trips and accurate PNG/JPEG output through the unified
   file workflow. Protect source replacement and returning/new-creation actions.
8. Extend P5a recovery and clipboard source import for this mode. Resume the same
   single-source pattern after refresh; pasted source replacement requires the
   normal confirmation and must not silently add an image.

**Likely touchpoints:** landing/editor markup, `src/js/app.js`,
`src/js/canvas.js`, existing layout and transform helpers, mode-specific rendering
code only where separation improves clarity, and shared panel styles.

**Gate:** R-10 symmetry/seams/controls, single-source serialization, project reopen,
mobile gestures, grouped history, and export tests pass. Performance meets recorded
targets without silently reducing document/export resolution.

### P9. Complete integration and release verification

1. Run the complete existing and added regression suite after targeted phase tests.
   Smoke-test `file://` and local HTTP, light/dark themes, old/new projects, and
   failed/cancelled file operations.
2. Execute the full R-01 device/orientation matrix and R-03 native zoom/crop tests.
   Include panel transitions, active Crop during view navigation, on-screen
   keyboards, safe areas, browser chrome changes, and viewport resize mid-gesture.
3. Check keyboard/screen-reader labels, focus return, 200% browser zoom, reduced
   motion, contrast, touch-target sizes, explicit reset discoverability, and
   desktop-only shortcut help. Do not claim formal certification without an audit.
   Audit setting ownership and command duplication against the canonical table;
   verify local Grid/Theme preferences survive project loads and Undo/Redo.
4. Measure latency/frame rate and memory/export behavior using P0 datasets.
   Verify layout/color/shape/pattern state survives mixed Undo/Redo sequences and
   project round-trips while view state remains transient.
5. Update README, quick reference, interaction patterns, UX/design references,
   and control help to the shipped behavior. Remove superseded full-screen-mobile,
   split Resize/Settings, independent Add, Adjust Done, grid-in-Canvas/project,
   binary-only Theme, separate Save/Export, manual-only saving, and legacy-only
   browser-restore instructions. Explain clipboard support and local-resume limits.
6. Mark roadmap phases complete only with evidence, known limitations, and a
   requirements-to-test checklist. Unresolved crop drift, lost work, mismatched
   exports, or inaccessible primary mobile actions block release.
7. Disable networking and stop the optional development server, then complete the
   core workflows directly from the local HTML: Open images/projects, edit, view
   preferences, generate arrangements/patterns, and save projects/PNG/JPEG.
   Check for external requests/assets and dependency/build changes. A feature that
   needs a backend, remote library, or required local server blocks release.
8. Verify clipboard/drop/picker confirmation parity and local auto-resume on the
   physical-device/browser matrix. Include storage denial/quota, private mode,
   page refresh during pending saves/Crop, later return, and multiple tabs.
   Clearly separate acknowledged browser limits from application data-loss bugs.

### P10. Redesign the interface

Delivered 2026-12-24, before P9. The decisions and what they replace are listed in
[requirements](./REQUIREMENTS.md#ui-redesign-decisions-2026-12-24); the resulting
system is described in the [design system reference](./DESIGN-SYSTEM-REFERENCE.md).
Earlier phase notes describe the interface as it was at that time.

#### Delivered

- New start page with bundled typeface and artwork, in `landing.css` and `landing.js`.
- Shared palette, typography and easing in `theme.css`; editor design in
  `studio.css`; older styles moved into a cascade layer by `foundation.css`.
- Dock and trays replacing the side panes, drawer and status bar, with the phone
  presentation where the open tool replaces the dock.
- One-click photo tools, photo thumbnails for layouts, colors picked from photos,
  shape buttons for Size, and animated layout changes in `studio.js`.
- Rebuilt Save, View and Shortcuts dialogs.
- Fixed: the Kaleidoscope source preview was blank until a control was moved.
- Fixed during the work: dragging Segments resized the tray on every odd value;
  the View mode and Immersive icons were missing in their active state.

#### Verification recorded

- Automated tests: 232 pass and 9 fail. The same 9 failed before the redesign.
  Tests for the removed drawer and edit button were replaced by tests for the
  dock, photo tools and start page layouts.
- Start page: Chrome, WebKit and Firefox engines on desktop; phone, tablet and
  desktop sizes in Chrome.
- Editor: Chrome only, at desktop, tablet, phone and short landscape sizes, using
  emulation for touch. Swap, undo and crop were exercised.
- Segments slider: steady 60 fps with a 24-megapixel source and no layout change
  while dragging, in headless Chrome.

#### Still open

- Editor checks in Safari and Firefox, on physical phones, and with a screen reader.
- A visual check of each confirmation dialog in its new style, and of the final
  header after its shortcuts button was removed.
- The 9 failing tests: three in `image-transform.test.js` (grid rendering, preset
  geometry in an empty section, arrangement reset) and six in
  `local-entry.test.js` (storage restrictions, bulk file picker, history controls
  during restore, two for arrangement reset, and layout choice keeping images).
- Unused rules in the older stylesheets can be removed.
- Considered but not built: previewing a layout on the canvas while hovering, and
  typed values for every slider.

## Validation strategy

- Use the existing runner: `node --test tests/*.test.js`.
- During each phase, run only relevant existing/new test files first, for example
  `node --test tests/image-transform.test.js tests/canvas-resize.test.js` for shared
  view/crop/resize contracts; run the full suite at integration or if failures cross
  subsystem boundaries.
- Extend existing tests for changed behavior; add focused suites only for genuinely
  new shape, gesture-view, generator, and Kaleidoscope behavior where necessary.
  Do not replace browser evidence with VM mocks or tests of constants.
- Browser checks must inspect actual overlay bounds, mask/alpha/matte pixels,
  symmetry/seam output, dimensions, and data preservation, not just control presence.
- This repository has no browser-test package/build pipeline today. Use available
  browser tooling and physical-device checks; do not introduce external application
  packages or a mandatory build/server dependency. Test tools are not shipped assets.
  Documentation-only edits do not require application tests.
- Validate direct-file offline use with networking disabled, not merely a localhost
  HTTP smoke test. Verify storage denial does not disable preferences or editing.
- Unit-test clipboard normalization/import routing and ordered/atomic checkpoint
  behavior with native API boundaries mocked. Also exercise real ClipboardEvent/
  clipboard APIs and native persistent storage across reloads: mocks alone cannot
  establish browser/OS file delivery, permissions, quotas, or `file://` durability.

## Requirement coverage

| Requirement | Primary delivery | Final evidence |
| --- | --- | --- |
| R-01 Mobile/accessibility | P0, P2 | P9 device and input matrix |
| R-02 Canvas/shape/border | P4 | Contour/export/data invariants and mobile preview |
| R-03 View zoom/crop drift | P3, mask integration P4 | Native gesture/overlay regression |
| R-04 Shared/resettable sliders | P1; new controls P4/P8 | Mouse/touch/keyboard and transaction tests |
| R-05 Unified Open/drop/paste | P5; mode routing P8 | File/clipboard classification, confirmation, and preservation matrix |
| R-06 Unified Save/export | P5; recovery status P5a; mode output P8 | Round-trip, alpha/matte, exact dimensions, distinct recovery/download status |
| R-07 Auto-apply/icons/menus | P2, P4, P5 | Ownership table, local preferences, dismissal, icon/shortcut audit |
| R-08 All-images color | P6 | Scope inheritance, history, project tests |
| R-09 Random geometry | P7 | Count/coverage/visibility and serialization tests |
| R-10 Kaleidoscope | P8 | Symmetry, quality, source count, mode workflow |
| R-11 Compatibility/reliability | P0-P9 | Legacy fixtures, offline/no-dependency checks, failure tests, benchmarks |
| R-12 Local preservation/resume | P5a; field integration P6-P8 | Refresh/later-return, atomic checkpoints, races, failures, recovery controls |

## Deferred recommendations

Comparison views, Kaleidoscope Explore, recent color swatches, and large-export
estimates are separate follow-ups
listed in [requirements](./REQUIREMENTS.md#4-recommended-follow-ups-not-approved-release-scope).
Do not insert them into the critical path without agreement. Cloud services,
animation/video, export DPI/scaling, and framework replacement remain out of scope.
Backend services, required local servers, and external application dependencies are
prohibited delivery changes, not deferred enhancements.
Clipboard import and automatic local preservation are approved P5/P5a scope, not
deferred recommendations. Persistent Undo history, multiple saved local projects,
automatic file downloads/write-back, and cloud sync are not introduced.
