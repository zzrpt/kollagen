# Design Tokens - Kollageen Collage Editor

## Color System

### Light Mode

**Neutrals (Grays)**
```
neutral-0    = #FFFFFF      (pure white, backgrounds)
neutral-50   = #FAFAFA      (off-white, subtle surfaces)
neutral-100  = #F3F4F6      (light gray, hover backgrounds)
neutral-200  = #E5E7EB      (light gray, borders)
neutral-300  = #D1D5DB      (gray, disabled states)
neutral-400  = #9CA3AF      (medium gray, secondary text)
neutral-500  = #6B7280      (gray, tertiary text)
neutral-600  = #4B5563      (dark gray, primary text)
neutral-700  = #374151      (darker gray, headings)
neutral-900  = #111827      (almost black, strong emphasis)
```

**Primary (Blue) - Main Brand Color**
```
primary-50   = #EFF6FF      (very light blue, lightest hover)
primary-100  = #DEE5FF      (light blue, light background)
primary-200  = #BED3FF      (medium light blue)
primary-300  = #9CBFFF      (medium blue)
primary-400  = #7AACFF      (medium-dark blue)
primary-500  = #5890FF      (primary shade)
primary-600  = #2563EB      (main blue - buttons, accents)
primary-700  = #1D4ED8      (hover/active state)
primary-800  = #1E40AF      (darker blue, pressed state)
primary-900  = #1E3A8A      (darkest blue, strong emphasis)
```

**Semantic Colors**
```
success  = #10B981          (green, positive actions)
warning  = #F59E0B          (amber, cautions)
error    = #EF4444          (red, destructive/errors)
info     = #2563EB          (blue, informational - same as primary)
```

**Canvas & UI Specific**
```
canvas-bg            = #FAFAFA          (subtle canvas background)
grid-line            = rgba(209, 213, 219, 0.3)  (faint grid)
selection-bg         = rgba(37, 99, 235, 0.08)   (image selection)
selection-border     = #2563EB           (image selection outline)
guide-line           = rgba(37, 99, 235, 0.1)    (layout guides)
divider              = #E5E7EB           (line separators)
```

---

### Dark Mode

**Neutrals (Grays)**
```
neutral-0    = #0F0F0F      (almost black, backgrounds)
neutral-50   = #1A1A1A      (very dark, primary surfaces)
neutral-100  = #262626      (dark gray, secondary surfaces)
neutral-200  = #404040      (gray, borders)
neutral-300  = #525252      (medium gray, disabled)
neutral-400  = #737373      (medium gray, secondary text)
neutral-500  = #A3A3A3      (light gray)
neutral-600  = #D4D4D8      (lighter gray, primary text)
neutral-700  = #E4E4E7      (very light gray)
neutral-900  = #FAFAFA      (off-white, strong emphasis)
```

**Primary (Blue)**
```
primary-50   = #0F1E3D      (darkest blue)
primary-100  = #1B2D54      (very dark blue)
primary-200  = #273D6E      (dark blue)
primary-300  = #334D88      (medium-dark blue)
primary-400  = #3F5DA2      (medium blue)
primary-500  = #4B6DBC      (medium-light blue)
primary-600  = #3B82F6      (main blue - lighter for dark mode)
primary-700  = #60A5FA      (hover/active - even lighter)
primary-800  = #93C5FD      (lighter blue, pressed state)
primary-900  = #BFDBFE      (lightest blue, strong emphasis)
```

**Semantic Colors**
```
success  = #34D399          (lighter green for dark)
warning  = #FBBF24          (lighter amber for dark)
error    = #F87171          (lighter red for dark)
info     = #3B82F6          (lighter blue - same as primary)
```

**Canvas & UI Specific**
```
canvas-bg            = #0F0F0F          (true black for OLED)
grid-line            = rgba(66, 66, 66, 0.3)   (faint grid)
selection-bg         = rgba(59, 130, 246, 0.08) (image selection)
selection-border     = #3B82F6           (image selection outline)
guide-line           = rgba(59, 130, 246, 0.1) (layout guides)
divider              = #404040           (line separators)
```

---

## Spacing Scale

```
0   = 0px
1   = 2px     (micro, details)
2   = 4px     (extra small)
3   = 6px     (small)
4   = 8px     (xs, most common gap)
6   = 12px    (small/medium)
8   = 16px    (medium, common padding)
10  = 20px    (medium/large)
12  = 24px    (large, common gap)
16  = 32px    (larger spacing)
20  = 40px    (xl spacing)
24  = 48px    (2xl)
32  = 64px    (3xl)
```

---

## Typography

### Font Families
```
sans:  -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif
mono:  'Monaco', 'Menlo', 'Ubuntu Mono', 'Courier New', monospace
```

### Font Sizes
```
10px   = xs (small labels, annotations)
12px   = sm (small text, secondary info)
14px   = base (body text, default)
16px   = lg (body, larger text)
18px   = xl (subheadings)
20px   = 2xl (medium headings)
24px   = 3xl (larger headings)
32px   = 4xl (main headings)
40px   = 5xl (hero text)
```

### Font Weights
```
400 = regular (body text, default)
500 = medium (input labels, medium emphasis)
600 = semibold (button text, subheadings)
700 = bold (headings, strong emphasis)
```

### Line Heights
```
1.2 = 1.2 (tight, headings)
1.4 = 1.4 (comfortable, body)
1.5 = 1.5 (normal, default body)
1.6 = 1.6 (relaxed, comfortable reading)
1.75 = 1.75 (loose, very comfortable)
```

---

## Shadows

### Light Mode
```
shadow-sm    = 0 1px 3px 0 rgba(0, 0, 0, 0.1)
shadow-md    = 0 4px 6px -1px rgba(0, 0, 0, 0.1)
shadow-lg    = 0 10px 15px -3px rgba(0, 0, 0, 0.1)
shadow-xl    = 0 20px 25px -5px rgba(0, 0, 0, 0.1)
shadow-inset = inset 0 2px 4px 0 rgba(0, 0, 0, 0.05)
```

### Dark Mode
```
shadow-sm    = 0 1px 3px 0 rgba(0, 0, 0, 0.4)
shadow-md    = 0 4px 6px -1px rgba(0, 0, 0, 0.5)
shadow-lg    = 0 10px 15px -3px rgba(0, 0, 0, 0.6)
shadow-xl    = 0 20px 25px -5px rgba(0, 0, 0, 0.7)
shadow-inset = inset 0 2px 4px 0 rgba(0, 0, 0, 0.5)
```

---

## Border Radius

```
sm   = 2px     (inputs)
md   = 4px     (buttons, default)
lg   = 8px     (cards, panels)
xl   = 12px    (modals)
2xl  = 16px    (large modals)
full = 999px   (circles)
```

---

## Transitions & Animations

### Durations
```
75ms   = fast (micro-interactions)
100ms  = quick (hover effects)
150ms  = standard (button, focus)
200ms  = comfortable (slide, fade)
250ms  = smooth (panel transitions)
300ms  = slower (theme switch)
```

### Easing
```
ease-out = cubic-bezier(0, 0, 0.2, 1) (fade-in, appear)
ease-in  = cubic-bezier(0.4, 0, 1, 1) (fade-out, disappear)
ease-in-out = cubic-bezier(0.4, 0, 0.2, 1) (balanced)
```

---

## Z-Index Scale

```
1   = dropdown, popover
20  = modal backdrop
30  = modal dialog
40  = tooltip
50  = notification/toast
100 = top-level modal
```

---

## Breakpoints

```
480px  = sm (small phones)
768px  = md (tablets)
1024px = lg (desktops)
1440px = xl (large desktops)
```

---

## Component Tokens

### Buttons
```
height-md    = 40px
padding-h    = 16px
border-radius = md (4px)
font-size    = 14px
font-weight  = 500
```

### Input Fields
```
height      = 40px
padding     = 8px 12px
border-width = 1px
border-radius = sm (2px)
```

### Sliders
```
track-height = 4px
thumb-size   = 24px
active-size  = 32px
```

### Canvas Area
```
padding      = 24px
border-radius = lg (8px)
border       = 1px dashed
```

---

**Version:** 1.0  
**Date:** 2026-12-15
