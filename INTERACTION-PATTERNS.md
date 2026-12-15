# Interaction Patterns & Micro-Interactions - Kollageen

## 1. Hover States

### Image Hover (Canvas)
**Timeline:**
```
0ms:     User hovers over image
         → No immediate change (wait for intent)

100ms:   Image detected as hover target
         → Subtle shadow appears
         → Surrounding images dimmed (opacity: 0.85)

200ms:   Edit icon fades in (opacity: 0 → 1)
         → Smooth 100ms transition
         → Icon centered on image

User keeps hovering:
         → Shadow deepens slightly
         → Edit icon maintains visibility
         → Cursor: pointer

User moves away:
         → Edit icon fades out
         → Shadow disappears
         → Surrounding images return to full opacity
```

**Visual Effect:**
```css
/* Image container on hover */
.image-cell:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  transition: box-shadow 100ms ease-out;
}

/* Surrounding images dimmed */
.canvas.image-hover ~ .image-cell:not(:hover) {
  opacity: 0.85;
  transition: opacity 100ms ease-out;
}

/* Edit icon fade in */
.image-cell .edit-icon {
  opacity: 0;
  pointer-events: none;
}

.image-cell:hover .edit-icon {
  opacity: 1;
  pointer-events: auto;
  animation: fadeIn 100ms ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
```

---

## 2. Click & Edit Icon

### Edit Icon Interaction
**Timeline:**
```
0ms:     User clicks edit icon
         → Ripple effect starts (subtle)
         → Icon scales to 1.1x

150ms:   Floating action menu appears
         → Slides in from center (scale: 0.8 → 1)
         → Smooth 200ms animation

User options:
  - Replace: File picker opens
  - Rotate: Quick buttons or dial appears
  - Flip: Toggle buttons
  - Crop: Crop overlay appears on canvas
  - Advanced: Adjustment panel slides in from right
  - Remove: Confirmation dialog

User clicks away:
         → Menu fades out (100ms)
         → Icon returns to normal
```

**Floating Menu Animation:**
```css
.action-menu {
  opacity: 0;
  transform: scale(0.8);
  pointer-events: none;
}

.action-menu.active {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
  animation: popIn 200ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes popIn {
  from {
    opacity: 0;
    transform: scale(0.8) translateY(10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
```

---

## 3. Slider Interactions

### Brightness Slider Example
**Timeline:**
```
Default State:
  Track color: #E5E5E5
  Thumb size: 24px
  Thumb color: #2563EB

User hovers over slider:
  150ms:  Track brightens: #D1D5DB
          Thumb enlarges: 24px → 28px
          Tooltip appears above showing current value
          
User clicks thumb and drags:
  Immediate: Thumb size: 28px → 32px
             Track becomes fully blue
             Real-time value display above
             Canvas updates in real-time (no debounce)
             
User releases:
  150ms:  Smooth snap to nearest increment
          Thumb size: 32px → 24px
          Real-time preview persists until action completes
```

**Code:**
```css
.slider {
  appearance: none;
  width: 100%;
  height: 4px;
  background: #E5E5E5;
  border-radius: 2px;
  outline: none;
  transition: background 150ms ease-out;
}

.slider:hover {
  background: #D1D5DB;
}

.slider::-webkit-slider-thumb {
  appearance: none;
  width: 24px;
  height: 24px;
  background: #2563EB;
  border-radius: 50%;
  cursor: grab;
  transition: width 150ms ease-out, height 150ms ease-out;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.slider::-webkit-slider-thumb:hover {
  width: 28px;
  height: 28px;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.slider::-webkit-slider-thumb:active {
  width: 32px;
  height: 32px;
  cursor: grabbing;
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.2);
}

/* Firefox */
.slider::-moz-range-thumb {
  /* same styles */
}
```

---

## 4. Slide-In Panels

### Adjustment Panel (Right Slide-In)
**Timeline:**
```
User clicks "Advanced":
  0ms:    Animation starts
          Canvas width: 100% → 70%
          Panel width: 0 → 30%
          Opacity: 0 → 1
          
  250ms:  Animation complete
          Panel fully visible
          Canvas shows adjustments live
          
Interaction during panel open:
  User can still click canvas images
  Adjustments update in real-time
  Canvas remains interactive
  
User closes panel:
  Canvas width: 70% → 100%
  Panel width: 30% → 0
  Smooth 250ms exit animation
```

**Code:**
```css
.canvas-container {
  transition: width 250ms cubic-bezier(0.4, 0, 0.2, 1);
  width: 100%;
}

.canvas-container.panel-open {
  width: 70%;
}

.adjustment-panel {
  position: fixed;
  right: 0;
  top: 56px; /* below header */
  width: 30%;
  height: calc(100vh - 56px);
  background: var(--color-surface);
  transform: translateX(100%);
  transition: transform 250ms cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.1);
  overflow-y: auto;
  padding: 24px;
}

.adjustment-panel.active {
  transform: translateX(0);
}
```

---

## 5. Settings Dropdown

### Dropdown Menu
**Timeline:**
```
User clicks "Settings ⚙":
  0ms:    Click detected
          Menu not yet rendered
          
  50ms:   Menu appears
          Opacity: 0 → 1
          Transform: scaleY(0.95) → 1
          Position: anchored to button
          
  150ms:  Animation complete
          User can interact
          
Menu open behavior:
  Hover over items → highlight (background color)
  Click to toggle/change setting
  Real-time preview on canvas for color/spacing
  
User clicks away or presses Esc:
  Menu fades out (100ms)
  Returns to closed state
```

**Code:**
```css
.settings-menu {
  position: absolute;
  top: 100%;
  right: 0;
  min-width: 300px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  z-index: 100;
  opacity: 0;
  transform: scaleY(0.95);
  transform-origin: top right;
  pointer-events: none;
  transition: opacity 150ms ease-out, transform 150ms ease-out;
}

.settings-menu.open {
  opacity: 1;
  transform: scaleY(1);
  pointer-events: auto;
}

.settings-menu-item {
  padding: 12px 16px;
  cursor: pointer;
  transition: background 150ms ease-out;
}

.settings-menu-item:hover {
  background: var(--color-neutral-100);
}
```

---

## 6. Modal Dialogs

### Export Dialog
**Timeline:**
```
User clicks "Export":
  0ms:    Click detected
          Backdrop begins fade-in
          Modal begins slide-up from bottom (mobile) or scale-in (desktop)
          
  200ms:  Animation complete
          User can interact with form
          Backdrop fully visible (opacity: 0.4)
          
During interaction:
  Format toggle: Instant feedback
  Quality slider: Real-time canvas preview (optional)
  
User clicks "Download" or "Cancel":
  150ms:  Modal and backdrop fade out
          Returns to editor
```

**Code:**
```css
/* Backdrop */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  opacity: 0;
  transition: opacity 150ms ease-out;
  z-index: 90;
}

.modal-backdrop.show {
  opacity: 1;
}

/* Modal */
.modal {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%) scale(0.95);
  opacity: 0;
  pointer-events: none;
  transition: all 200ms cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 100;
  min-width: 400px;
  background: var(--color-surface);
  border-radius: 12px;
  box-shadow: 0 20px 25px rgba(0, 0, 0, 0.15);
  padding: 32px;
}

.modal.show {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
  pointer-events: auto;
}

/* Mobile */
@media (max-width: 768px) {
  .modal {
    bottom: 0;
    left: 0;
    right: 0;
    top: auto;
    transform: translateY(100%);
    min-width: auto;
    border-radius: 12px 12px 0 0;
  }
  
  .modal.show {
    transform: translateY(0);
  }
}
```

---

## 7. Toast Notifications

### Toast Lifecycle
**Timeline:**
```
Event triggered (e.g., image exported):
  0ms:    Toast created
          Position: bottom-right (desktop) or bottom (mobile)
          Opacity: 0
          
  100ms:  Fade and slide in
          Opacity: 0 → 1
          Transform: slideUp
          
  Duration based on type:
  - Success: 2000ms
  - Warning: 4000ms
  - Error: 6000ms (longer for user to read)
  
  Auto-dismiss time:
  User can manually dismiss (click ✕)
  
  On dismiss:
  Fade and slide out (150ms)
  Remove from DOM
```

**Code:**
```css
.toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: var(--color-surface);
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
  opacity: 0;
  transform: translateY(100px);
  transition: all 200ms ease-out;
  z-index: 110;
  max-width: 400px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.toast.show {
  opacity: 1;
  transform: translateY(0);
}

/* Toast types */
.toast.success {
  border-left: 4px solid #10B981;
  background: rgba(16, 185, 129, 0.1);
}

.toast.error {
  border-left: 4px solid #EF4444;
  background: rgba(239, 68, 68, 0.1);
}

.toast.warning {
  border-left: 4px solid #F59E0B;
  background: rgba(245, 158, 11, 0.1);
}

/* Mobile */
@media (max-width: 768px) {
  .toast {
    bottom: 16px;
    right: 16px;
    left: 16px;
  }
}
```

---

## 8. Keyboard Focus Indicator

### Focus Ring Animation
**Timeline:**
```
User tabs to interactive element:
  Immediate: Focus ring appears
             Ring color: Blue (#2563EB or #3B82F6)
             Ring width: 2px
             Ring offset: 2px
             
Interaction state:
  - Hover + Focus: Both effects visible
  - Active + Focus: Inset shadow, focus ring still visible
  
User tabs away:
  Focus ring disappears
  Smooth fade (100ms) on some browsers
```

**Code:**
```css
/* Global focus styles */
*:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
  border-radius: 2px;
}

button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
  border-radius: 4px;
}

input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
  border-radius: 2px;
}

/* Remove default focus outline */
*:focus:not(:focus-visible) {
  outline: none;
}
```

---

## 9. Smooth Transitions Reference

### Standard Durations
```
Micro interactions (button hover): 150ms
Slide/fade in/out: 200-250ms
Page transitions: 300ms
Large layout shifts: 300-400ms
Tooltips: 100ms (appear), 50ms (disappear)
```

### Easing Functions
```
ease-out: cubic-bezier(0, 0, 0.2, 1)
  Used for: fade-in, slide-in, elements appearing
  
ease-in: cubic-bezier(0.4, 0, 1, 1)
  Used for: fade-out, slide-out, elements disappearing
  
ease-in-out: cubic-bezier(0.4, 0, 0.2, 1)
  Used for: smooth, balanced transitions
  
bounce: cubic-bezier(0.68, -0.55, 0.265, 1.55)
  Used for: playful interactions (sparingly)
```

---

## 10. Canvas Interactions

### Pan (Hold Spacebar)
```
User holds Spacebar + drag:
  Cursor changes to grab (open hand) → grabbing (closed hand)
  Canvas pans smoothly (momentum optional)
  Other interactions disabled during pan
  Release spacebar → normal state
```

### Zoom (Scroll / Pinch)
```
Desktop scroll wheel:
  Scroll up → zoom in (1.1x per increment)
  Scroll down → zoom out
  Max zoom: 400%
  Min zoom: 10%
  Smooth momentum scrolling (optional)
  
Mobile pinch:
  Two-finger pinch → zoom
  Smooth, responsive (no debounce)
```

### Canvas Drag (Move Image)
```
On image in canvas:
  User drags image → repositions within collage
  Smooth drag with constraints (stays in bounds)
  Snap to grid (optional setting)
  Real-time preview
  Shadow follows cursor
```

---

## 11. Dark Mode Transition

### Theme Switch Animation
**Timeline:**
```
User changes theme in Settings:
  Immediate: State updates
  
  100ms:    CSS custom properties update
            All colors transition simultaneously
            
  300ms:    Animation complete
            Smooth, cohesive color shift
            
Preference: 300ms ease-out for all color transitions
```

**Code:**
```css
/* Global color transition */
:root {
  transition: background-color 300ms ease-out, 
              color 300ms ease-out,
              border-color 300ms ease-out,
              box-shadow 300ms ease-out;
}

/* Disable on prefers-reduced-motion */
@media (prefers-reduced-motion: reduce) {
  :root {
    transition: none;
  }
}
```

---

## 12. Accessibility Considerations

### Reduced Motion
```css
@media (prefers-reduced-motion: reduce) {
  /* Disable all animations */
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

### High Contrast Mode
```css
@media (prefers-contrast: more) {
  .button {
    border-width: 2px; /* increase from 1px */
    font-weight: 600; /* increase from 500 */
  }
  
  .slider {
    height: 6px; /* increase from 4px */
  }
}
```

### Touch Feedback
```css
@media (hover: none) and (pointer: coarse) {
  /* Mobile: no hover, use active state */
  .button:active {
    background: var(--color-accent-dark);
    transform: scale(0.98);
  }
}
```

---

**Version:** 1.0  
**Date:** 2026-12-15  
**Use:** Reference for implementing smooth, modern interactions
