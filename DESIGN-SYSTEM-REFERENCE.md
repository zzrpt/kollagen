# Design System Reference - Sophisticated Dark Theme

## Color Palette

### Primary Accent
- **Primary Blue**: #4169FF (main brand)
- **Hover**: #2E52D4
- **Active**: #1F36A8
- **Subtle**: #0D1A4D

### Neutrals (14-shade grayscale)
```
#FFFFFF     White (backgrounds, text inversions)
#FAFBFC     Almost white (hover states)
#F3F4F7     Light gray
#ECE8F4     Lightest gray (subtle)
#E2E3E9     Light gray (borders)
#CCCFD8     Gray
#9B9FB0     Mid gray
#6D7280     Gray text
#515763     Darker gray
#3A3F52     Very dark (borders, text)
#242D41     Dark background
#141D33     Darker background
#0A0F1A     Almost black
#000000     Pure black
```

### Semantic
- **Success**: #12A86A (green)
- **Warning**: #D97E1F (orange)
- **Danger**: #D4433B (red)
- **Info**: #0891B2 (cyan)

---

## Typography

### Font Stack
```css
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
```

### Size Scale
| Use | Size | Pixels |
|-----|------|--------|
| Tiny | var(--text-xs) | 12px |
| Small | var(--text-sm) | 13px |
| Base | var(--text-base) | 15px |
| Large | var(--text-lg) | 17px |
| XL | var(--text-xl) | 20px |
| 2XL | var(--text-2xl) | 24px |
| 3XL | var(--text-3xl) | 30px |
| 4XL | var(--text-4xl) | 36px |
| 5XL | var(--text-5xl) | 44px |
| 6XL | var(--text-6xl) | 56px |

### Font Weights
- **400** (Regular): Body text, descriptions
- **500** (Medium): Secondary labels, metadata
- **600** (Semibold): Button labels, card titles
- **700** (Bold): Major headings (use sparingly)

### Line Heights
- **1.2** (tight): Headings
- **1.5** (normal): Body text
- **1.75** (relaxed): Large blocks

### Letter Spacing
- **-0.02em** (tight): Headings
- **-0.01em** (normal): Body
- **0em** (neutral): Default
- **0.02em** (wide): Labels, uppercase

---

## Spacing Scale

All spacing uses consistent multiples:

| Variable | Value | Use |
|----------|-------|-----|
| --spacing-0 | 0 | No space |
| --spacing-2 | 2px | Minimal gap |
| --spacing-4 | 4px | Icon/text gap |
| --spacing-6 | 6px | Tight spacing |
| --spacing-8 | 8px | Micro spacing |
| --spacing-12 | 12px | Padding in components |
| --spacing-16 | 16px | Base padding (1rem) |
| --spacing-20 | 20px | 1.25rem |
| --spacing-24 | 24px | 1.5rem section |
| --spacing-32 | 32px | 2rem section |
| --spacing-48 | 48px | Large gap |
| --spacing-64 | 64px | Major gap |

---

## Component Sizes

### Buttons
- **Small**: 30px height
- **Regular**: 38px height
- **Large**: 44px height
- **Radius**: 8px
- **Padding**: 16px horizontal

### Inputs
- **Height**: 38px
- **Padding**: 12px horizontal, 8px vertical
- **Radius**: 8px

### Cards & Containers
- **Radius**: 12px
- **Padding**: 24px
- **Shadow**: 0 2px 6px rgba(0, 0, 0, 0.16)

### Top Bar
- **Height**: 56px
- **Padding**: 24px horizontal
- **Shadow**: 0 1px 3px rgba(0, 0, 0, 0.1)

---

## Shadows (Flat Modern)

| Level | CSS | Use |
|-------|-----|-----|
| **sm** | 0 1px 3px rgba(0,0,0,0.12) | Subtle elements |
| **md** | 0 2px 6px rgba(0,0,0,0.16) | Cards, hover |
| **lg** | 0 4px 12px rgba(0,0,0,0.2) | Floating menus |
| **xl** | 0 8px 24px rgba(0,0,0,0.24) | Modals |
| **2xl** | 0 12px 32px rgba(0,0,0,0.28) | Prominent modals |

---

## Border Radius

| Size | Pixels | Use |
|------|--------|-----|
| **sm** | 6px | Small elements |
| **md** | 8px | Buttons, inputs |
| **lg** | 12px | Cards, dropdowns |
| **xl** | 16px | Large sections |
| **2xl** | 20px | Major containers |
| **full** | 9999px | Circles, pills |

---

## Animations

### Timing Scale
- **Fast**: 120ms (quick feedback)
- **Normal**: 180ms (standard interaction)
- **Slow**: 240ms (panel slide)
- **Slower**: 300ms (theme change)

### Easing Functions
- **ease-in**: `cubic-bezier(0.4, 0, 1, 1)` - Exiting
- **ease-out**: `cubic-bezier(0, 0, 0.2, 1)` - Entering
- **ease-in-out**: `cubic-bezier(0.4, 0, 0.2, 1)` - Complex
- **ease-smooth**: `cubic-bezier(0.25, 0.46, 0.45, 0.94)` - Natural
- **ease-precise**: `cubic-bezier(0.33, 0.67, 0.67, 1)` - Intentional

### Common Interactions
- **Hover**: 180ms ease-out
- **Click feedback**: 180ms scale 0.98
- **Slide-in panel**: 240ms cubic-bezier
- **Modal appear**: 180ms scale + fade
- **Theme switch**: 300ms all properties

---

## Z-Index Scale

| Layer | Value | Use |
|-------|-------|-----|
| **dropdown** | 1000 | Settings, menus |
| **sticky** | 1020 | Fixed elements |
| **fixed** | 1030 | Navigation bar |
| **modal-backdrop** | 1040 | Modal background |
| **modal** | 1050 | Modal dialog |
| **popover** | 1060 | Floating menus |
| **tooltip** | 1070 | Tooltips |

---

## Responsive Breakpoints

| Name | Width | Use |
|------|-------|-----|
| **sm** | 640px | Small tablet |
| **md** | 768px | Tablet |
| **lg** | 1024px | Large tablet/small desktop |
| **xl** | 1280px | Desktop |
| **2xl** | 1536px | Large desktop |

Mobile-first approach: Use `min-width` media queries.

---

## Accessibility

### Focus States
- **Outline**: 2px solid #4169FF
- **Offset**: 2px
- **Fallback ring**: Box shadow

### Contrast Ratios
- **Text on background**: 4.5:1 (minimum)
- **Large text**: 3:1
- **UI components**: 3:1

### Keyboard Support
- **Tab**: Navigate
- **Enter/Space**: Activate
- **Escape**: Close modals
- **Arrow Keys**: Fine-tune

### Motion Respect
- Respects `prefers-reduced-motion`
- Fallback: 1ms animations when motion disabled
- No auto-playing animations

---

## Component Specifications

### Entry Button
- Width: 240px (grid unit)
- Height: 180px minimum
- Gap: 1rem between elements
- Icon: 28px, centered
- Title: 1rem / 600 weight
- Description: 0.8125rem / 400 weight, gray

### Drag & Drop Zone
- Width: 100% max 600px
- Height: 240px
- Border: 2px dashed #3A3F52
- Icon: 40px, centered
- Text: 0.9375rem, centered
- Hover: Border color #4169FF

### Layout Card
- Width: 160px minimum (grid)
- Height: Aspect ratio 1:1
- Padding: 1rem
- Preview: Grid layout preview
- Label: 0.8125rem / 600 weight

### Top Bar
- Height: 56px fixed
- Padding: 0 24px
- Logo: 0.9375rem / 700 weight
- Icons: 40px buttons, 0.75rem gaps
- Border: 1px bottom #3A3F52

---

## Implementation Tips

1. **Always use CSS variables** for colors, spacing, and timing
2. **Never hardcode values** - reference design tokens
3. **Keep hover effects subtle** - 180ms transitions
4. **Align to grid** - use 8px or 16px increments
5. **Maintain hierarchy** - font size and weight create structure
6. **Test contrast** - ensure WCAG AA compliance
7. **Respect motion preferences** - prefers-reduced-motion
8. **Keep it flat** - minimal shadows, no gradients
9. **Be consistent** - same patterns everywhere
10. **Professional always** - no playful effects

---

**Last Updated**: 2026-12-15  
**Theme**: Sophisticated Dark  
**Version**: 1.0
