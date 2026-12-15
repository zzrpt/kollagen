# Quick Reference - Kollageen UX/Design

## 🎯 At a Glance

**Type:** Modern, canvas-first image collage editor  
**UI Model:** Minimalist, contextual, inline editing  
**Target:** Photographers, designers, casual users (2-20 images)  
**Philosophy:** Maximum canvas, minimum UI  
**Deployment:** Fully local, offline, zero dependencies  

---

## 🗺️ Navigation Map

```
START HERE
    ↓
Landing Page (3 choices)
├─ "START FRESH" → Layout Selection
│  └─ Choose layout → Editor with empty collage
│
├─ "BROWSE FILES" → File Selection
│  └─ Select images → Recommended layout → Editor
│
└─ "DRAG & DROP" (Zone Active)
   └─ Drop images → Auto-detect → Recommended layout → Editor

EDITOR INTERFACE
├─ Top Bar (56px, Minimal)
│  ├─ ≡ File Menu (New, Open, Save, Export)
│  ├─ Logo / Project Name
│  ├─ ← Back (return to landing)
│  ├─ ⚙ Settings Dropdown (borders, spacing, background)
│  └─ ⬇ Export Button (prominent)
│
├─ Main Canvas Area (90%+ of viewport)
│  ├─ Hover over image → Edit Icon Appears
│  ├─ Click Edit Icon → Floating Action Menu
│  │  ├─ ✎ Replace Image
│  │  ├─ ↻ Rotate (90°/360°)
│  │  ├─ ⤭ Flip H/V
│  │  ├─ ✂ Crop
│  │  ├─ ⚙ Advanced (slide-in panel)
│  │  └─ 🗑 Remove
│  │
│  └─ Select Action
│     ├─ Inline actions (replace, rotate, flip)
│     ├─ Crop overlay (on canvas)
│     └─ Advanced panel (slide-in from right)
│
└─ Settings Dropdown (Compact Menu)
   ├─ Border Width & Color
   ├─ Image Gap
   ├─ Canvas Background
   ├─ Canvas Size
   ├─ Theme (Light/Dark/System)
   └─ ⚙ Advanced Settings (more options)
```

---

## 🎨 Color Palette (Quick Reference)

### Light Mode
```
Background:    #FFFFFF (white)
Text Primary:  #111827 (almost black)
Text Secondary: #4B5563 (dark gray)
Accent:        #2563EB (blue) ← Primary brand color
Border:        #E5E7EB (light gray)
Success:       #10B981 (green)
Warning:       #F59E0B (amber)
Error:         #EF4444 (red)
```

### Dark Mode
```
Background:    #0F0F0F (almost black)
Text Primary:  #FAFAFA (white)
Text Secondary: #D4D4D8 (light gray)
Accent:        #3B82F6 (lighter blue)
Border:        #404040 (dark gray)
Success:       #34D399 (lighter green)
Warning:       #FBBF24 (lighter amber)
Error:         #F87171 (lighter red)
```

---

## ⏱️ Animation Timings

```
Hover effects:        150ms ease-out
Fade in/out:         100ms ease-out
Slide-in panels:     250ms cubic-bezier
Modal appear:        200ms scale-in
Theme switch:        300ms ease-out
Tooltip appear:      100ms (disappear 50ms)
```

---

## 📱 Responsive Breakpoints

```
Desktop:  1200px+   Full UI, all features
Tablet:   768-1199px Stacked, touch-optimized
Mobile:   <768px    Full-screen canvas, bottom sheet
```

---

## ⌨️ Keyboard Shortcuts (Essential)

```
⌘/Ctrl + Z       Undo
⌘/Ctrl + Shift+Z Redo
⌘/Ctrl + S       Save
⌘/Ctrl + E       Export
Delete           Remove image
Space (hold)     Pan canvas
Scroll           Zoom
Esc              Close panels
Tab/Shift+Tab    Navigate
```

---

## 🎯 Key UX Interactions

### Edit Image (Full Flow)
```
1. Hover over image in canvas
   → Edit icon fades in (100ms)
   → Surrounding images dim (opacity 0.85)

2. Click edit icon
   → Floating action menu pops in (200ms, scale animation)
   → Menu options: Replace, Rotate, Flip, Crop, Advanced, Remove

3. Click action
   → "Replace" → File picker
   → "Rotate" → Quick 90°/360° or free dial
   → "Flip" → Toggle buttons
   → "Crop" → Crop overlay on canvas
   → "Advanced" → Slide-in adjustment panel (250ms)
   → "Remove" → Delete with undo

4. Adjust (if Advanced selected)
   → Panel shows sliders: Zoom, Brightness, Contrast, Saturation, Opacity
   → Real-time canvas preview (no lag)
   → Close panel → Changes persist
```

### Configure Canvas (Borders, Spacing, Background)
```
1. Click Settings ⚙ (top right)
   → Dropdown menu appears (150ms, scaleY)

2. Adjust controls
   → Border Width: Slider or input
   → Border Color: Color picker dropdown
   → Image Gap: Slider or input
   → Canvas Background: Color picker
   → Canvas Size: Dropdown or custom input

3. See changes in real-time on canvas
   → No page refresh needed
   → Smooth transitions

4. Close dropdown
   → Click away or press Esc
   → Settings persist (auto-saved)
```

### Export Collage
```
1. Click Export ⬇ button (top right)
   → Export modal appears (200ms, centered)

2. Select options
   → Format: JPEG (default) or PNG
   → Quality: 85% (JPEG only, slider)
   → Resolution: Web (default), Print, Hi-Res, Custom
   → Filename: Pre-filled with timestamp, editable

3. Click Download
   → Modal closes
   → File downloads
   → Toast: "✓ Collage exported!"
```

---

## 🚀 Performance Targets

```
Interaction response:    < 100ms
Canvas re-render:        < 16ms (60fps)
Image load (20MP):       < 500ms
Export (web resolution): < 3 seconds
Memory (20 images):      < 300MB
```

---

## ♿ Accessibility Essentials

```
Keyboard:    Tab, Enter, Arrows, Esc, Delete
Screen Reader: Semantic HTML, ARIA labels, live regions
Visual:      4.5:1 contrast (text), 2px focus outline
Motion:      Respects prefers-reduced-motion
Colors:      Not color-alone differentiation
Fonts:       14px minimum (readable)
Targets:     44-60px (touch), 2px (hover areas)
```

---

## 📂 File Structure (Quick Reference)

```
Kollageen/
├── README.md                        ← Start here
├── REQUIREMENTS.md                  ← Feature list
├── UX-CONCEPT-MODERN.md             ← Design philosophy
├── INTERACTION-PATTERNS.md          ← Animation details
├── DESIGN-TOKENS.md                 ← Colors, spacing, etc.
├── IMPLEMENTATION-ROADMAP.md        ← Build phases
│
└── src/
    ├── index.html                   (single page)
    ├── css/
    │   ├── variables.css            (design tokens)
    │   ├── base.css                 (global styles)
    │   ├── layout.css               (responsive)
    │   ├── components.css           (UI components)
    │   ├── animations.css           (keyframes)
    │   └── dark-mode.css            (dark mode)
    └── js/
        ├── app.js                   (main controller)
        ├── editor.js                (editor logic)
        ├── canvas.js                (Canvas API)
        ├── ui.js                    (interactions)
        ├── storage.js               (IndexedDB)
        ├── keyboard.js              (shortcuts)
        └── utils.js                 (helpers)
```

---

## 🎯 Development Checklist

### Phase 1: Foundation
- [ ] HTML/CSS skeleton
- [ ] Responsive layout (mobile, tablet, desktop)
- [ ] Design tokens in CSS variables
- [ ] Dark/light mode toggle
- [ ] Basic components (buttons, sliders, inputs)

### Phase 2: Canvas & Editor
- [ ] Canvas setup (HTML5)
- [ ] Image loading & thumbnails
- [ ] Layout templates (2×2, 3×3, asymmetric)
- [ ] Canvas rendering (borders, spacing, images)
- [ ] Responsive canvas sizing

### Phase 3: Image Editing
- [ ] Hover → Edit Icon flow
- [ ] Floating action menu
- [ ] Brightness/Contrast/Saturation sliders
- [ ] Rotate, flip, crop
- [ ] Real-time canvas updates

### Phase 4: Advanced
- [ ] Slide-in adjustment panel
- [ ] Special arrangements (kaleidoscope, mirror, spiral)
- [ ] Settings dropdown menu
- [ ] Export functionality
- [ ] Project save/load (IndexedDB)

### Phase 5: Polish
- [ ] Smooth animations & transitions
- [ ] Keyboard shortcuts
- [ ] Accessibility testing (WCAG 2.1 AA)
- [ ] Performance optimization
- [ ] Mobile gestures (pinch, swipe)
- [ ] User testing & iterations

---

## 🎓 Design Principles (Condensed)

1. **Canvas First** - Collage is the star, UI is secondary
2. **Minimal Chrome** - 90%+ viewport is canvas, minimal top bar
3. **Contextual UI** - Controls appear only when needed (hover, click)
4. **Inline Editing** - No modal dialogs for image edits, use floating menus/panels
5. **Real-Time Feedback** - All changes visible immediately on canvas
6. **Smooth Motion** - 150-250ms transitions, natural easing, modern aesthetic
7. **Mobile-First** - Responsive design that works on all devices
8. **Zero Dependencies** - Pure HTML/CSS/JavaScript, no frameworks or external packages

---

## 📊 Feature Summary

| Feature | Status | Priority |
|---------|--------|----------|
| Landing Page (3 flows) | Spec | High |
| Layout Templates | Spec | High |
| Image Editing | Spec | High |
| Hover → Edit Icon | Spec | High |
| Settings Menu | Spec | High |
| Canvas Configuration | Spec | High |
| Undo/Redo (10 ops) | Spec | Medium |
| Project Save/Load | Spec | Medium |
| Export (JPEG/PNG) | Spec | High |
| Dark/Light Mode | Spec | High |
| Keyboard Shortcuts | Spec | Medium |
| Accessibility (WCAG AA) | Spec | High |
| Responsive (mobile) | Spec | High |
| Special Arrangements | Spec | Low |
| Kaleidoscope | Spec | Low |
| Mirror/Radial/Spiral | Spec | Low |
| Batch Adjustments | Spec | Low |
| Advanced Settings | Spec | Low |

---

## 🎨 Component Color Tokens

```css
/* Use these CSS variables in all components */

/* Text */
--color-text-primary:   #111827 (light), #FAFAFA (dark)
--color-text-secondary: #4B5563 (light), #D4D4D8 (dark)

/* Backgrounds */
--color-bg:             #FFFFFF (light), #0F0F0F (dark)
--color-surface:        #FAFAFA (light), #1A1A1A (dark)

/* Interactive */
--color-accent:         #2563EB (light), #3B82F6 (dark)
--color-accent-hover:   #1D4ED8 (light), #60A5FA (dark)

/* Semantic */
--color-success:        #10B981 (light), #34D399 (dark)
--color-warning:        #F59E0B (light), #FBBF24 (dark)
--color-error:          #EF4444 (light), #F87171 (dark)

/* Structural */
--color-border:         #E5E7EB (light), #404040 (dark)
--color-divider:        #D1D5DB (light), #333333 (dark)
```

---

## 📌 Key Decision Points (Revisit if Needed)

1. **Sidebar vs. Contextual Menus** ✓ DECIDED: Contextual (hover/click)
2. **Modal vs. Slide-In Panels** ✓ DECIDED: Slide-in for adjustments, minimal modals
3. **Persistent Sidebars** ✓ DECIDED: No persistent sidebars, canvas first
4. **Layout Selection** ✓ DECIDED: Choose layout before OR after images
5. **Real-Time Preview** ✓ DECIDED: All changes shown immediately on canvas
6. **Keyboard Shortcuts** ✓ DECIDED: Essential shortcuts + customizable
7. **Dark Mode Default** ✓ DECIDED: Respect system preference, manual toggle

---

## 🔗 Related Links

- [UX-CONCEPT-MODERN.md](./UX-CONCEPT-MODERN.md) - Full UX design
- [DESIGN-TOKENS.md](./DESIGN-TOKENS.md) - Design language details
- [INTERACTION-PATTERNS.md](./INTERACTION-PATTERNS.md) - Animation timelines
- [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md) - Build phases

---

**Version:** 2.0  
**Date:** 2026-12-15  
**Status:** 🎯 Ready for Implementation  
**Next Step:** Begin Phase 1
