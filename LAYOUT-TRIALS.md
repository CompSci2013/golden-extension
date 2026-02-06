# Layout Trial Options

This document captures the different layout approaches being evaluated for the discover pages.

## Problem Statement

The original simple-prime implementation used individual collapsible panels with pop-out support. When migrating to golden-extension with GoldenLayout, all panels ended up in a tab-based system, losing:
- Individual panel collapse/expand functionality
- Simple visual hierarchy of stacked panels

Additionally, the `@if` / `*ngIf` approach for rendering different panel types is cumbersome - every new panel requires adding another conditional block to the template.

## Goals

1. **Collapsible panels** - Users can collapse/expand individual panels
2. **Drag-drop reordering** - Users can reorder panels to their preference
3. **Pop-out support** - Panels can be opened in separate windows
4. **Easy to add new panels** - Minimal boilerplate when adding new panel types
5. **Rich layout features** (nice to have) - Resizable splits, nested layouts, tab stacking

---

## Option 1: CDK Drag-Drop with Collapsible Panels

**Branch:** `layout/trial001`

**Approach:** Replace GoldenLayout entirely with Angular CDK drag-drop. Each panel is wrapped in a collapsible container with drag handle, collapse button, and pop-out button.

**Pros:**
- Simple, straightforward implementation
- Full control over panel appearance and behavior
- Lightweight - no external layout library
- Individual collapse/expand works naturally

**Cons:**
- Loses GoldenLayout features (resizable splits, nested layouts, tab stacking)
- Still uses `@if` blocks for each panel type (cumbersome)
- Only vertical stacking - no side-by-side arrangements

**Key Files:**
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.html`
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.ts`
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.scss`

---

## Option 2: Hybrid GoldenLayout with Collapsible Wrappers

**Branch:** `layout/trial002`

**Approach:** Keep GoldenLayout for the main layout system but wrap each panel content in a collapsible container component. This preserves GoldenLayout's rich features (resizable splits, nested layouts, tab stacking) while adding individual panel collapse/expand.

**Pros:**
- Retains all GoldenLayout features
- Resizable panel splits
- Nested row/column layouts
- Tab stacking for grouping panels
- Serializable complex layouts
- Individual collapse/expand via wrapper component

**Cons:**
- More complex implementation
- Two layout systems interacting (GoldenLayout + collapse wrappers)
- Still uses panel-specific conditionals unless combined with Option 3

**Key Concept:**
```html
<!-- GoldenLayout provides the container, wrapper adds collapse -->
<app-collapsible-wrapper [title]="'Statistics'" [panelId]="'statistics-1'">
  <app-statistics-panel-2 ...></app-statistics-panel-2>
</app-collapsible-wrapper>
```

---

## Option 3: Dynamic Panel Registry

**Branch:** `layout/trial003`

**Approach:** Create a panel registry that maps panel IDs to component types and their configurations. Use Angular's `NgComponentOutlet` or dynamic component creation to render panels from a single template block, eliminating repetitive `@if` conditionals.

**Pros:**
- Adding new panels = one registry entry (minimal boilerplate)
- Single template handles all panel types
- Clean separation of panel definitions from layout logic
- Can be combined with either Option 1 (CDK) or Option 2 (GoldenLayout)

**Cons:**
- Dynamic component creation is more complex
- Input/output binding requires extra handling
- Slightly harder to debug (indirection)

**Key Concept:**
```typescript
// Panel registry - add new panels here
const PANEL_REGISTRY: PanelDefinition[] = [
  {
    id: 'query-control',
    title: 'Query Control',
    component: QueryControlComponent,
    inputs: (ctx) => ({ domainConfig: ctx.domainConfig }),
    outputs: (ctx) => ({
      urlParamsChange: ctx.onUrlParamsChange,
      clearAllFilters: ctx.onClearAllFilters
    })
  },
  {
    id: 'statistics-1',
    title: 'Statistics',
    component: StatisticsPanel2Component,
    inputs: (ctx) => ({
      domainConfig: ctx.domainConfig,
      chartIds: ['manufacturer', 'top-models']
    })
  },
  // Add new panels with one entry...
];
```

```html
<!-- Single template for all panels -->
@for (panelId of panelOrder; track panelId) {
  <app-panel-wrapper [panelId]="panelId">
    <ng-container
      *ngComponentOutlet="getComponent(panelId); inputs: getInputs(panelId)">
    </ng-container>
  </app-panel-wrapper>
}
```

---

## Comparison Matrix

| Feature | Trial 001 (CDK) | Trial 002 (Hybrid GL) | Trial 003 (Registry) |
|---------|-----------------|----------------------|---------------------|
| Collapsible panels | Yes | Yes | Yes |
| Drag-drop reorder | Yes | Yes (via GL) | Yes |
| Pop-out support | Yes | Yes | Yes |
| Resizable splits | No | Yes | Depends on base |
| Nested layouts | No | Yes | Depends on base |
| Tab stacking | No | Yes | Depends on base |
| Easy to add panels | No (@if blocks) | No (@if blocks) | Yes (registry) |
| Implementation complexity | Low | Medium | Medium |
| External dependencies | CDK only | GoldenLayout | CDK or GL |

---

## Evaluation Criteria

When comparing branches, evaluate:

1. **User Experience**
   - How intuitive is collapse/expand?
   - Is drag-drop smooth?
   - Does pop-out work correctly?

2. **Developer Experience**
   - How many lines to add a new panel?
   - Is the code easy to understand?
   - Is debugging straightforward?

3. **Visual Appearance**
   - Does it match the simple-prime aesthetic?
   - Are panel headers clean and functional?

4. **Performance**
   - Any lag during interactions?
   - Memory usage reasonable?

---

## Implementation Status

- [x] Trial 001 - CDK Drag-Drop (branch: `layout/trial001`)
- [x] Trial 002 - Hybrid GoldenLayout (branch: `layout/trial002`)
- [x] Trial 003 - Dynamic Panel Registry (branch: `layout/trial003`)

---

## Key Files by Branch

### Trial 001 (`layout/trial001`)
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.html` - CDK drag-drop template
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.ts` - Panel state, drag-drop handlers
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.scss` - Panel wrapper styles

### Trial 002 (`layout/trial002`)
- `frontend/src/framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component.ts` - Reusable wrapper
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.ts` - GoldenLayout + wrapper integration

### Trial 003 (`layout/trial003`)
- `frontend/src/framework/services/panel-registry.service.ts` - Panel registry service
- `frontend/src/app/features/automobile/automobile-discover/automobile-panel-definitions.ts` - Panel definitions
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.ts` - Registry-based panel creation
