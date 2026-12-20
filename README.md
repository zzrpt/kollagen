# Kollageen - Modern Image Collage Editor

A cutting-edge, fully-local web-based image collage editor. Create beautiful visual arrangements of images with professional-grade tools and an intuitive, modern UI. No server, no dependencies, runs entirely in your browser.

## 🎯 Vision

Kollageen is a **canvas-first, minimalist collage editor** inspired by modern design tools like Figma and Canva. The UI fades into the background—your collage is the star.

**Key Philosophy:**
- Maximum 2 clicks to edit any image
- 90%+ of viewport is canvas
- Real-time, responsive feedback
- Smooth, modern animations
- Works offline, locally stored

---

## 🚀 Quick Start Flows

Open [src/index.html](./src/index.html) directly in a modern browser; no server or internet connection is required. Drop up to 20 images onto the landing page or choose **Add images** to browse for several at once. To resume a project, choose **Open collage** or drop one `.kollageen` file on its own. Alternatively, browse the layouts for 2–9 images, choose a composition, then click an empty section to add an image. Hover over an image or select it to reveal its edit button.

Double-click or double-tap an image, press **C** with an image selected, or choose **Crop** from its edit button to reframe it directly on the canvas. Drag to pan, scroll or pinch to zoom, and twist with two fingers to rotate. Use the arrow keys to pan (Shift for larger steps). Select **Done** to keep changes or **Cancel** / **Esc** to discard them.

Choose **Adjust & transform** for zoom, rotation, flip, and color controls. Changes apply immediately; the transform and color sections each have a separate reset.

Open **Settings** to choose a canvas preset, portrait or landscape orientation, or custom dimensions (up to 8192 pixels per side and 16.7 megapixels total). Some browsers may reject larger print presets; choose a smaller size if prompted. The outer border and image gap both start at 15 px and are linked by default; adjusting either sets both to the same width. Turn off **Link border and gap** to change them independently. A 10 px gap leaves 10 px between adjacent images. Optionally show the 16 × 16 grid while editing; it is not exported.

The editor footer shows the collage dimensions, resolution in megapixels, and image count. Drop images onto the editor and confirm to add them, or use **Add** in the desktop header or **Add images** in the mobile menu. You can import up to 20 images; breaking sections apart can create more than 20.

Hover over an image or click or tap it to select it and reveal its edit button. Click that button to open the centered controls; keyboard users can select an image with the arrow keys, press **Enter** to focus the edit button, and activate it. Hover over a control to see what it does; click outside or press **Esc** to close. The directional arrows merge an image into all adjoining sections along that edge when the result is rectangular. The selected image and its edits remain; the neighboring images are discarded. **Break apart** restores the section's original pieces, each with an independently editable copy of the retained image. Your custom sections are preserved when adding or removing images where possible. If removing an image would require resetting the arrangement, you can cancel or confirm the reset.

Drag an image onto another to swap their positions. On touch screens, hold an image briefly before dragging. Each image keeps its edits; the collage sections stay in place.

Hover over a separator, or tap it on a touch screen, to reveal its controls. Drag the center handle to resize the neighboring sections; drag a junction to move the connected boundaries. Junctions snap near the 16 × 16 grid lines, even when the grid is hidden, unless snapping would violate the section constraints. Press **G** to show or hide the grid. Junctions on the canvas edge slide along that edge. When a section spans multiple neighbors, its shared separator moves as one line. If a separator cannot move in either direction without breaking these constraints, its center handle is hidden; move a junction instead. Guides show snapping; junctions can slide along their limits, but sections cannot overlap, collapse, or become concave. Images reframe automatically while retaining their adjustments. Once separator controls are visible, use **Tab** and the arrow keys on a handle (Shift for larger steps); **Esc** dismisses the controls or cancels an active drag. Separator controls and guides are not exported.

Choose **Apply arrangement** in the editor toolbar or menu to browse layouts for the current number of images. Applying a layout keeps the images, their edits, and canvas settings. The same pane offers **Reset to grid** to restore the default arrangement after confirmation.

Use the desktop header or mobile collage menu to add images, resize the canvas, save or open an editable `.kollageen` file, change the theme, open Settings, or export. Resize, Settings, export, and image adjustments open as left-side panes; Crop stays on the canvas. In resize mode, drag a side or corner, use the dimension fields, or focus a handle and use the arrow keys (Shift for larger steps). Typed dimensions apply when you leave a field and preserve the aspect ratio by default; uncheck the constraint to change them independently. Drag and keyboard handles remain unrestricted. Press **Enter**, click the canvas, or choose **Done** to keep edits; **Esc** cancels resize, crop, adjustments, or settings. Dragging or pinching in Crop does not finish it. Custom resize limits are the same as in Settings; browser canvas limits may be lower.

Use **Ctrl/⌘ + S** to save an editable collage, **Ctrl/⌘ + O** to open one, and **Ctrl/⌘ + E** to export. Press **?** or use the keyboard shortcuts button to see available shortcuts.

Editable collage files include the images, edits, and custom section geometry, so they can be large. Keep the downloaded file to continue editing later using **Open collage** on the landing page or in the editor menu. Returning home with images asks for confirmation and discards the current collage; save it first if you want to keep it. Opening another collage asks for confirmation before replacing your current work.

Some browsers restrict local storage for files opened directly. If storage is unavailable, theme preferences cannot be retained between sessions, but editable collage files can still be saved and opened.

### Landing Page
1. **Drag & Drop** → Drop up to 20 images → Layout chosen automatically
2. **Add images** → Browse for images → Layout chosen automatically
3. **Choose a layout** → Click an empty cell to add an image, then use the header or mobile menu to add more
4. **Open collage** → Browse for or drop a saved `.kollageen` file

### Editor
1. **Hover, click, or tap an image** → Floating action menu
2. **Click an action** → Edit the selected image
3. **Available actions include:**
   - Replace image
   - Adjust & transform (zoom, rotation, flip, brightness, contrast, saturation, opacity)
   - Crop directly on the canvas
   - Remove
4. **Configure globally** → Settings (canvas size, borders, spacing, grid)
5. **Export** → Download as JPEG or PNG

---

## 📋 Documentation

### Core Specifications
- **[REQUIREMENTS.md](./REQUIREMENTS.md)** - Functional and technical requirements
- **[UX-CONCEPT-MODERN.md](./UX-CONCEPT-MODERN.md)** ⭐ **START HERE** - Modern UI/UX design philosophy and flows
- **[INTERACTION-PATTERNS.md](./INTERACTION-PATTERNS.md)** - Micro-interactions, animations, timelines with code
- **[DESIGN-TOKENS.md](./DESIGN-TOKENS.md)** - Color palette, typography, spacing, shadows (CSS variables)
- **[IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md)** - Phased implementation plan and success criteria

### Reading Order
1. Start with **UX-CONCEPT-MODERN.md** to understand the user experience
2. Review **DESIGN-TOKENS.md** for the visual language
3. Study **INTERACTION-PATTERNS.md** for detailed animations
4. Check **REQUIREMENTS.md** for complete feature list
5. Use **IMPLEMENTATION-ROADMAP.md** as your build guide

---

## ✨ Core Features

### Image Management
- 📸 Drag & drop or file picker to add images
- 🖼️ Support for 20-50MP high-resolution images
- 🎞️ Thumbnail preview in editor
- ➕ Add/remove images with auto-rearrange (no gaps)

### Collage Layouts
- **Grid Templates:** 2×2, 3×3, 2×3, 3×2, 4×4, asymmetric (1+2, 2+1, L-shape, etc.)
- **Special Arrangements:**
  - 🔄 **Kaleidoscope** - Central image with rotated/mirrored copies (4-way, 6-way, 8-way)
  - 🪞 **Mirror** - Horizontal/vertical symmetry
  - ◉ **Radial** - Concentric circles
  - ⚡ **Spiral** - Spiral formation
- **Layout Recommendation Engine** - Auto-suggests optimal layouts based on image count and aspect ratios

### Image Editing (Per-Image)
- 🔍 **Zoom/Scale** - Fit, fill, or custom percentage
- 🔄 **Rotation** - 90° increments + free rotation (0-360°)
- ↔️ **Flip** - Horizontal and vertical
- ✂️ **Crop** - Reframe within the layout cell using pan, zoom, rotation and flip
- **Color Adjustments:**
  - Brightness (-100 to +100)
  - Contrast (-100 to +100)
  - Saturation (-100 to +100)
  - Opacity (0-100%)

### Canvas Configuration
- **Border Control:**
  - Width (0–100 px)
  - Color (picker + presets)
  - Corner radius (0–1000 px)
- **Spacing Control:**
  - Gap between images (0–100 px)
  - Uniform across all images
  - Live preview
- **Background:**
  - Solid colors (picker)
  - Transparent option
  - Presets (white, black, gray)
- **Canvas Size:**
  - Presets (web, square, print ratios)
  - Custom dimensions
  - Aspect ratio locked

### Project Management
- 💾 **Save collage** - Download an editable file containing images and edits
- 📂 **Open collage** - Resume editing from a local file
- Previously saved browser projects can be restored from the menu when available.

### Export & Output
- **Formats:** JPEG (quality adjustable), PNG (lossless)
- **Resolutions:**
  - Web: 1920×1080, 1200×800, 1080×1080
  - Print: 2x, 3x, 4x upscaling
  - Custom: User-defined resolution
- **Download** - Direct browser download with an editable filename that defaults to a UTC date and time

### Responsive Design
- **Desktop** (1200px+) - Full UI, all features
- **Tablet** (768-1199px) - Stacked layout, touch-optimized
- **Mobile** (<768px) - Full-screen canvas, bottom sheet controls, 60px+ touch targets
- **Dark/Light Mode** - System preference auto-detection + manual toggle

### Accessibility (WCAG 2.1 AA)
- ⌨️ Keyboard navigation (Tab, Enter, Arrows, Esc)
- 🔊 Screen reader support (semantic HTML, ARIA)
- 👁️ 4.5:1 contrast ratio, focus indicators
- 🚫 Respect `prefers-reduced-motion` and `prefers-contrast`

### Performance
- <100ms response to all interactions
- <16ms canvas re-render (60fps)
- <500ms load high-res images
- <3s export time (web resolution)

---

## 🎨 Modern UX Highlights

### Interaction Model
```
Landing Page
    ↓
Choose Entry Method (Start Fresh / Browse / Drag)
    ↓
Select Layout or Images
    ↓
Editor Interface
    ├─ Hover, click, or tap image → Floating action menu
    ├─ Select action → Inline or Slide-in panel
    └─ Real-time canvas preview
    
Global Settings
    └─ Top-right dropdown (borders, spacing, background, etc.)
```

### Visual Design
- **Minimalist Aesthetic** - Maximum whitespace, zero chrome
- **Canvas-Centric** - 90%+ of viewport is collage
- **Smooth Animations** - 150-250ms transitions, natural easing
- **Modern Color Palette** - Vibrant blue accents, carefully balanced neutrals
- **Dark/Light Modes** - Seamless theme switching

### Keyboard Shortcuts
```
⌘/Ctrl + Z       Undo
⌘/Ctrl + Shift+Z Redo
⌘/Ctrl + N       New collage
⌘/Ctrl + E       Export
Space (hold)     Pan canvas
Delete           Remove image
Scroll           Zoom
Arrow Keys       Fine-tune position
```

---

## 🛠️ Technology Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Responsive layout, dark mode, animations
- **JavaScript (ES6+)** - Vanilla, no frameworks initially
- **Canvas 2D API** - Image rendering and composition

### Storage
- **LocalStorage** - User preferences and older browser saves
- **File API** - Image import, editable collage files, export downloads

### Browser Support
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Modern mobile browsers

### Zero Dependencies
- ✅ No npm packages
- ✅ No frameworks (React, Vue, etc.)
- ✅ No build tools initially (vanilla setup)
- ✅ No external services
- ✅ Runs offline

---

## 📁 Project Structure

```
Kollageen/
├── README.md                        (This file)
├── REQUIREMENTS.md                  (Feature spec)
├── UX-CONCEPT-MODERN.md             (UX design)
├── INTERACTION-PATTERNS.md          (Animations, timelines)
├── DESIGN-TOKENS.md                 (Colors, typography, spacing)
├── IMPLEMENTATION-ROADMAP.md        (Build phases)
│
└── src/
    ├── index.html                   (Entry point)
    ├── css/
    │   ├── variables.css            (Design tokens as CSS custom properties)
    │   ├── base.css                 (Global styles, typography, reset)
    │   ├── layout.css               (Responsive grid, flexbox)
    │   ├── components.css           (Button, slider, input, card styles)
    │   ├── animations.css           (Keyframes, transitions, timings)
    │   └── dark-mode.css            (Dark mode color overrides)
    │
    └── js/
        ├── app.js                   (Main app controller, state management)
        ├── editor.js                (Editor logic, collage manipulation)
        ├── canvas.js                (Canvas rendering, image composition)
        ├── ui.js                    (UI interactions, event handlers)
        ├── resize.js                (Canvas resize controls)
        ├── keyboard.js              (Keyboard shortcuts)
        └── utils.js                 (Helper functions, calculations)
```

---

## 🎯 Implementation Phases

### Phase 1: Foundation
- HTML/CSS skeleton with responsive layout
- Design tokens implementation
- Dark/light mode support
- Basic component styles

### Phase 2: Canvas & Editor
- HTML5 Canvas setup
- Image loading, resizing, thumbnails
- Layout template rendering
- Border, spacing configuration

### Phase 3: Image Editing
- Hover → Edit Icon flow
- Floating action menu
- Brightness, contrast, saturation sliders
- Rotate, flip, crop functionality

### Phase 4: Advanced Features
- Slide-in adjustment panel
- Special arrangements (kaleidoscope, mirror, spiral, radial)
- Settings side pane
- Export functionality

### Phase 5: Polish & Optimization
- Smooth animations and transitions
- Keyboard shortcuts
- Project save/load (local files)
- Accessibility testing (WCAG 2.1 AA)
- Performance optimization
- Mobile gesture support (pinch, swipe)

---

## 🎓 Design Philosophy

### Key Principles

1. **Canvas First**
   - Collage is the focal point
   - UI is secondary and minimal
   - 90%+ of viewport for canvas

2. **Contextual UI**
   - A single edit button appears on hover
   - Menus only when needed
   - Progressive disclosure

3. **Minimal Chrome**
   - No persistent sidebars
   - Single top bar (hamburger menu, logo, settings, export)
   - Clean, spacious aesthetic

4. **Inline Editing**
   - Compact centered image controls and slide-in panels
   - Real-time canvas preview

5. **Modern Interactions**
   - Smooth 150-250ms transitions
   - Natural easing curves
   - Inspired by Figma, Canva
   - Desktop + mobile-first responsive

6. **Performance**
   - Sub-100ms interaction response
   - 60fps canvas rendering
   - <3s export time
   - <300MB memory (20 images)

---

## 🚀 Getting Started (Future)

```bash
# Clone repository
git clone https://github.com/yourusername/kollageen.git
cd kollageen

# Open in browser
open src/index.html

# Or serve locally (if adding build tools later)
npx http-server src/
```

---

## 📸 Screenshots (Coming Soon)

- Landing page (mobile, tablet, desktop)
- Editor interface (light and dark mode)
- Hover → Edit icon flow
- Floating action menu
- Adjustment panel
- Export dialog

---

## 🌟 Inspiration

- **Figma** - Minimalist, canvas-centric interface
- **Canva** - Intuitive layout templates
- **Adobe Creative Cloud** - Professional-grade tools
- **Modern Web Design** - Clean, spacious aesthetics

---

## 📝 Notes for Implementers

### CSS Architecture
- Use CSS custom properties (tokens) throughout
- Mobile-first responsive approach
- BEM naming methodology (optional but recommended)
- Minimal, maintainable styles

### JavaScript Approach
- Start with vanilla JavaScript (no frameworks)
- Simple state management (global object or similar)
- Modular file structure (canvas.js, ui.js, etc.)
- Future-proof: consider Svelte or Alpine if needed

### Canvas Rendering
- Efficient layer rendering (background → images → borders → UI)
- Image caching and downsampling for display
- Responsive canvas sizing (auto-scale to viewport)
- Optimization: render only changed regions

### Mobile Optimization
- Touch targets: 44-60px minimum
- Gesture support: pinch-zoom, two-finger rotate, swipe-dismiss
- Bottom sheet panels (slide up from bottom)
- Simplified toolbar on mobile

---

## ⚡ Performance Checklist

- [ ] Sub-100ms interaction response
- [ ] <16ms canvas re-render (60fps)
- [ ] <500ms image load (20MP)
- [ ] <3s export (web resolution)
- [ ] <300MB memory footprint
- [ ] Lazy load images (don't load all at once)
- [ ] Clear canvas when updating (no artifact trails)
- [ ] Downsampled display versions (keep originals for export)

---

## ♿ Accessibility Checklist

- [ ] Keyboard navigation (Tab, Enter, Arrows, Esc)
- [ ] Screen reader support (semantic HTML, ARIA labels)
- [ ] 4.5:1 contrast ratio (text, light/dark modes)
- [ ] 3:1 contrast ratio (large elements)
- [ ] Focus indicators (clear, visible, blue outline)
- [ ] Color + outline (not color-alone differentiation)
- [ ] `prefers-reduced-motion` respected
- [ ] `prefers-contrast: more` support
- [ ] Readable font sizes (14px minimum)
- [ ] Form labels properly associated

---

## 📄 License

(To be determined - MIT, GPL, Creative Commons, etc.)

---

## 👨‍💻 Contributing

(Contribution guidelines coming soon)

---

## 📧 Contact

(Contact/feedback information coming soon)

---

## 🔄 Changelog

### v2.0 (Current - UX Specification)
- ✅ Modern UX concept finalized
- ✅ Interaction patterns detailed
- ✅ Design tokens specified
- ✅ Implementation roadmap created
- 🔄 Ready for Phase 1 development

### v1.0 (Initial Requirements)
- ✅ Project vision defined
- ✅ Feature list compiled
- ✅ Technical requirements specified

---

**Last Updated:** 2026-12-15  
**Version:** 2.0 (UX Specification)  
**Status:** 🎯 Ready for Implementation  
**Next Step:** Begin Phase 1 (HTML/CSS skeleton + design tokens)
