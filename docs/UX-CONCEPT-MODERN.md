# UX and interaction model

This document describes the current user experience rather than an early concept mockup.

## Landing page

The landing page offers three paths:

1. Add or drop up to 20 images to create a collage.
2. Select a layout card to start with empty sections and add images to them.
3. Open an editable `.kollageen` project, either from the file picker or by dropping one project file.

A sample collage moves through the real layout presets, or becomes a drifting kaleidoscope when that mode is chosen. It can be paused, stops when off screen, and stays still when reduced motion is requested.

The layout picker shows one image count at a time (2–9). The editor can work with 1–20 imported images and can offer additional layouts based on the current count.

## Editor

The artwork sits in the middle with floating controls around it. The header holds home, undo/redo, View (which includes shortcuts) and Save. The dock separates Add from the Size, Shape, Layout (Pattern in Kaleidoscope), and Spacing tools. Spacing includes border and gap color. On phones the open tool takes the dock's place, led by its own icon, which leaves more room for the artwork.

Selecting a photo shows its tools beside it: crop, adjust, replace, remove, and a More menu for merging or breaking apart sections. Dragging a photo onto another swaps them. Layout changes, swaps and undo play as movement.

The visual language and its files are described in the [design system reference](./DESIGN-SYSTEM-REFERENCE.md).

## Canvas editing

- Crop/reframe is direct manipulation within the image's section: drag to pan, scroll or pinch to zoom, and twist with two fingers to rotate.
- Adjust offers zoom, rotation, flips, brightness, contrast, saturation, hue, sharpness, and opacity.
- Hovering near a separator reveals controls for reshaping sections. The 16 × 16 grid is optional, but remains the snapping guide when hidden.
- Layout changes keep the current images and their edits. Resetting to the default layout requires confirmation.

## Canvas settings and output

The dock covers canvas size and proportions, border and gap, their shared color, the outer shape and corner radius. Grid visibility is a workspace preference under View. Image, canvas, and layout changes preview on the canvas as they are made.

The app downloads either an editable `.kollageen` project or a rendered PNG/JPEG. It keeps an automatic recovery copy in the browser, does not download projects on its own, and never sends images to a remote service.

## Keyboard and touch

**View → Help**, or `?`, opens a centered, mode-aware Quick guide with direct links to editing tools. A second tab lists shortcuts and touch gestures. Keyboard users can select images, focus their tools, operate crop/separator/resize controls, and use the standard undo, redo, save, open, and export shortcuts. Touch input supports tapping, crop gestures, and hold-to-swap.

See the [quick reference](./QUICK-REFERENCE.md) for commands and [interaction patterns](./INTERACTION-PATTERNS.md) for behavior details.
