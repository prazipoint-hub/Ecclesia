# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Ecclesia
**Generated:** 2026-11-05 16:06:08
**Category:** Premium Enterprise Church Management SaaS
**Design Dials:** Variance 3/10 (Restrained) | Motion 2/10 (Subtle) | Density 8/10 (Operational)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#164E87` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#1D5FA7` | `--color-secondary` |
| Accent/CTA | `#2563EB` | `--color-accent` |
| Background | `#F7FAFC` | `--color-background` |
| Foreground | `#102033` | `--color-foreground` |
| Muted | `#EAF3FC` | `--color-muted` |
| Border | `#DCE5EE` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| Ring | `#2563EB` | `--color-ring` |

**Color Notes:** Deep navy navigation, sapphire actions, white surfaces and restrained blue-gray support tones.

### Typography

- **Heading Font:** Inter
- **Body Font:** Inter
- **Technical identifiers:** JetBrains Mono
- **Mood:** premium, corporate, calm, precise, trustworthy

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');
```

### Spacing Variables

*Density: 8/10 — Compact operational interfaces with generous section spacing*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 8px 24px rgba(8,31,58,0.08)` | Menus and elevated controls |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #164E87;
  color: white;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #164E87;
  border: 1px solid #C8D5E2;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  transition: all 200ms ease;
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border: 1px solid #DCE5EE;
  border-radius: 16px;
  padding: 24px;
  box-shadow: var(--shadow-sm);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  border-color: #C8D5E2;
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #DCE5EE;
  border-radius: 10px;
  font-size: 14px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #2563EB;
  outline: none;
  box-shadow: 0 0 0 3px rgba(37,99,235,0.10);
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Premium Corporate Operations

**Keywords:** Structured hierarchy, calm white surfaces, excellent tables, compact controls, deliberate whitespace, trustworthy finance UI

**Best For:** Business intelligence dashboards, financial analytics, enterprise reporting, operational dashboards, data warehousing

**Key Effects:** Subtle row highlighting, clear focus rings, lightweight skeletons, stable 200ms transitions

### Page Pattern

**Pattern Name:** Scope-Aware Operations Workspace

- **Information Strategy:** Page header, role-relevant metrics, primary work queue, secondary insight.
- **Action Placement:** One clear primary action in the page header; contextual actions near their data.
- **Section Order:** 1. Context and actions, 2. Key metrics, 3. Primary records/workflow, 4. Supporting detail.

---

## Motion

**Standard transition:** `200ms cubic-bezier(0.4, 0, 0.2, 1)` for color, border, opacity, shadow and subtle translation. Respect `prefers-reduced-motion`; avoid route overlays and scale effects on ordinary cards.

---

## Anti-Patterns (Do NOT Use)

- ❌ Ornate design
- ❌ Unfiltered record-heavy pages

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
