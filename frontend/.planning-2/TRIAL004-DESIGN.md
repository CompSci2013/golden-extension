# Trial 004 Design Document: Reorderable Resizable Collapsible Panel System

**Version:** 2.0
**Date:** 2026-02-06
**Status:** DRAFT - Pending Approval

---

## Problem Statement

The automobile discover page needs:
1. **Collapsible panels** that truly free vertical space when collapsed
2. **Drag-drop reordering** of panels via a handle
3. **Drag-to-resize panel height** - users can grab panel edges to adjust height
4. **Persistence** of panel order, collapsed state, and panel heights to user preferences
5. **Easy panel addition** without excessive boilerplate
6. **Internal tabs/splits** - panels may contain tabbed or split content internally

Previous trials (001-003) used GoldenLayout, which constrained panels to fixed container sizes, preventing true collapse behavior.

---

## Design Synthesis

This design synthesizes findings from research documents:
- [CDK-DRAG-DROP-RESEARCH.md](../planning/CDK-DRAG-DROP-RESEARCH.md)
- [PANEL-REGISTRY-RESEARCH.md](../.planning/PANEL-REGISTRY-RESEARCH.md)
- [COMPONENT-RENDERING-RESEARCH.md](../.planning/COMPONENT-RENDERING-RESEARCH.md)
- [PREFERENCE-PERSISTENCE-RESEARCH.md](../.planning/PREFERENCE-PERSISTENCE-RESEARCH.md)
- [PRIMENG-SPLITTER-RESEARCH.md](PRIMENG-SPLITTER-RESEARCH.md) *(new)*

---

## PrimeNG Splitter Analysis

### Component Overview

PrimeNG (v17.18.15, already in project) provides a `Splitter` component that separates and resizes panels via draggable gutters.

**Key Properties:**

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `layout` | string | 'horizontal' | Orientation: 'horizontal' or 'vertical' |
| `panelSizes` | number[] | null | Initial sizes as percentages |
| `minSizes` | number[] | null | Minimum sizes per panel |
| `gutterSize` | number | 4 | Divider thickness in pixels |
| `stateKey` | string | null | localStorage/sessionStorage key for persistence |
| `stateStorage` | string | 'session' | 'session' or 'local' |

**Events:**

| Event | Description |
|-------|-------------|
| `onResizeStart` | Fired when user begins dragging gutter |
| `onResizeEnd` | Fired when user releases gutter; provides new sizes |

**Built-in State Persistence:**
```html
<p-splitter
  layout="vertical"
  stateKey="automobile-panel-sizes"
  stateStorage="local">
```
This automatically saves/restores panel sizes to localStorage.

### Evaluation: Does PrimeNG Splitter Solve Our Problem?

| Requirement | PrimeNG Splitter | CDK Drag-Drop | Verdict |
|-------------|------------------|---------------|---------|
| Drag-to-resize height | **Yes** (vertical layout) | No | Splitter |
| Reorder panels | No | **Yes** | CDK |
| Collapse/expand | No (removes panel entirely) | No | Custom |
| Persist sizes | **Yes** (stateKey) | N/A | Splitter |
| Persist order | No | Manual | Custom |
| Internal tabs/splits | Can nest splitters | N/A | Splitter |

**Conclusion:** PrimeNG Splitter provides **resize** and **size persistence**, but not **reordering** or **collapse**. A hybrid approach is needed.

### Integration Challenges

1. **Splitter expects fixed panel count** - Adding/removing panels at runtime requires re-initialization
2. **Reordering within Splitter is not supported** - CDK drag-drop cannot reorder Splitter panels natively
3. **Collapse removes panel** - Splitter has no "minimize to header" concept

### Hybrid Architecture Options

**Option A: Splitter as outer container, CDK for reorder (Complex)**
- Wrap entire panel stack in vertical Splitter
- Use CDK drag-drop within each Splitter panel
- Problem: Panel count must be fixed; reordering panels means reordering Splitter children

**Option B: CDK for reorder, custom resize handles (Moderate)**
- Use CDK drag-drop for panel reordering
- Add custom resize handles between panels (not Splitter)
- Problem: Must implement resize logic manually

**Option C: Splitter inside each panel (Recommended)**
- Use CDK drag-drop for panel reordering and collapse
- Use PrimeNG Splitter *inside* panels that need internal splits/tabs
- Add custom resize capability to CollapsiblePanelWrapper
- Benefits: Clean separation of concerns, leverages both libraries' strengths

---

## Architecture Decision Record

### Decision 1: Remove GoldenLayout from Outer Container

**Context:** GoldenLayout wraps panels in fixed containers, preventing collapse from freeing space.

**Decision:** Replace GoldenLayout with a native CSS flexbox vertical stack for the outer panel container.

**Rationale:**
- Flexbox naturally allows children to collapse and expand
- GoldenLayout adds complexity without benefit for the outer container
- Individual panels can use PrimeNG Splitter internally for tabs/splits

**Note:** GoldenLayout may still be used *inside* individual panels if complex layouts are needed.

---

### Decision 2: Use CDK Drag-Drop with Template-Driven Rendering

**Context:** Need drag-drop reordering that works with Angular change detection.

**Decision:** Use `cdkDropList` + `cdkDrag` with `@for` loop and `@switch` for panel content.

**Alternatives Considered:**

| Approach | Verdict | Rationale |
|----------|---------|-----------|
| `@switch` in template | **Selected** | Explicit, type-safe, full IDE support, easy debugging |
| `ngComponentOutlet` | Deferred | Output binding requires workarounds, adds complexity for 6 panels |
| `createComponent()` | Rejected | Manual DOM attachment breaks CDK position tracking |
| `ViewContainerRef` | Rejected | More boilerplate than benefit at this scale |

**Key Implementation Points:**
1. `cdkDrag` must be an Angular directive (import `CdkDrag`), not a DOM attribute
2. Use `track panelId` in `@for` (not `track $index`) for stable DOM reconciliation
3. Data model must be manually updated in `onPanelDrop()` via `moveItemInArray()`
4. `cdkDragHandle` must be a descendant of the `cdkDrag` element

---

### Decision 3: Add Drag-to-Resize Panel Height

**Context:** Users need to adjust individual panel heights by dragging panel edges.

**Decision:** Implement custom resize handles on `CollapsiblePanelWrapperComponent` using CSS resize or a lightweight resize directive.

**Alternatives Considered:**

| Approach | Verdict | Rationale |
|----------|---------|-----------|
| PrimeNG Splitter (outer) | Rejected | Cannot combine with CDK reordering; fixed panel count |
| CSS `resize: vertical` | **Fallback** | Native, simple, but limited UX (small corner handle) |
| Custom resize directive | **Selected** | Full control, can place handle at bottom edge |
| CDK drag for resize | Possible | Repurpose drag for resize, but adds complexity |

**Implementation Approach:**

Add a resize handle (gutter) at the bottom of each panel:

```html
<div class="panel-wrapper" [style.height.px]="panelHeight">
  <div class="panel-header">...</div>
  <div class="panel-content">
    <ng-content></ng-content>
  </div>
  <div class="resize-handle"
       (mousedown)="startResize($event)"
       pTooltip="Drag to resize">
  </div>
</div>
```

**Resize Logic:**
```typescript
startResize(event: MouseEvent): void {
  const startY = event.clientY;
  const startHeight = this.panelHeight;

  const onMouseMove = (e: MouseEvent) => {
    this.panelHeight = Math.max(this.minHeight, startHeight + (e.clientY - startY));
  };

  const onMouseUp = () => {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    this.savePanelHeight();
  };

  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
}
```

**Persistence:** Panel heights saved to `UserPreferencesService` alongside order and collapsed state.

---

### Decision 4: Use PrimeNG Splitter Inside Panels (Optional)

**Context:** Some panels may need internal tabs, splits, or resizable sub-sections.

**Decision:** Allow PrimeNG Splitter to be used *inside* individual panel content, not as the outer container.

**Example Use Case:**
```html
<app-collapsible-panel-wrapper panelId="statistics" title="Statistics">
  <p-splitter layout="horizontal" stateKey="stats-splitter">
    <ng-template pTemplate>
      <app-chart-a />
    </ng-template>
    <ng-template pTemplate>
      <app-chart-b />
    </ng-template>
  </p-splitter>
</app-collapsible-panel-wrapper>
```

**Benefits:**
- Leverages Splitter's built-in resize and state persistence
- Does not interfere with outer CDK drag-drop reordering
- Clean separation: outer system handles panels, inner system handles content layout

---

### Decision 5: Remove PanelRegistryService (Simplify)

**Context:** The existing `PanelRegistryService` is only used for `getDefaultPanelOrder()`, not for rendering.

**Decision:** Remove the service. Keep panel metadata as a simple exported constant.

**Rationale:**
- The registry provides no rendering benefit - template uses hardcoded `@switch`
- For 6 panels, explicit template code is clearer than dynamic abstraction
- Registry pattern becomes valuable at 15+ panels or with plugin architecture

**Replacement:**

```typescript
// automobile-panel-metadata.ts
export const AUTOMOBILE_PANELS = {
  'query-control': { title: 'Query Control', defaultCollapsed: true, defaultHeight: 80 },
  'statistics': { title: 'Statistics', defaultCollapsed: false, defaultHeight: 300 },
  // ... etc
} as const;

export const AUTOMOBILE_DEFAULT_PANEL_ORDER = Object.keys(AUTOMOBILE_PANELS);
```

---

### Decision 6: Add Synchronous Getters to UserPreferencesService

**Context:** Current code uses `take(1)` pattern which is verbose and error-prone.

**Decision:** Add `getCurrentPanelOrder()`, `getCurrentCollapsedPanels()`, and `getCurrentPanelHeights()` methods.

**Rationale:**
- BehaviorSubject already stores current value - expose it
- Eliminates risk of infinite loops from subscription-based saves
- Reduces code from 5 lines to 1 line per save operation

**Additional Enhancement:** Remove dead backend API code that causes 5-second timeout delay.

**Pattern:**

```typescript
// For reactive UI updates (read):
this.prefs.getPanelOrder().pipe(takeUntil(this.destroy$)).subscribe(...)

// For modifications (write):
const current = this.prefs.getCurrentPanelOrder();
const updated = moveItemInArray([...current], oldIndex, newIndex);
this.prefs.savePanelOrder(updated);
```

---

### Decision 7: Keep and Enhance CollapsiblePanelWrapperComponent

**Context:** Existing component handles collapse, drag handle, and pop-out.

**Decision:** Enhance with resize handle capability.

**Changes:**
1. Add resize handle element at bottom of panel
2. Add `panelHeight` input with default from metadata
3. Add resize event handling (mousedown/mousemove/mouseup)
4. Add `minHeight` constraint (prevent collapse to zero)
5. Emit height changes for persistence
6. Ensure `cdkDragHandle` is properly imported and applied
7. Verify `CdkDragHandle` is in standalone imports array

**New Inputs/Outputs:**
```typescript
@Input() defaultHeight: number = 200;
@Input() minHeight: number = 50;
@Output() heightChange = new EventEmitter<number>();
```

---

## Component Architecture

```
AutomobileDiscoverComponent
├── <div cdkDropList>
│   └── @for (panelId of panelOrder; track panelId)
│       └── <div cdkDrag>
│           └── @switch (panelId)
│               ├── @case ('query-control')
│               │   └── <CollapsiblePanelWrapper [defaultHeight]="80">
│               │       └── <QueryControlComponent />
│               ├── @case ('statistics')
│               │   └── <CollapsiblePanelWrapper [defaultHeight]="300">
│               │       └── <p-splitter> (optional internal splits)
│               │           └── <StatisticsPanel2Component />
│               └── ... more cases
└── UserPreferencesService (persistence: order, collapsed, heights)
```

---

## Persistence Schema

```typescript
interface PanelPreferences {
  order: string[];                    // ['query-control', 'statistics', ...]
  collapsed: string[];                // ['query-control'] (IDs of collapsed panels)
  heights: Record<string, number>;    // { 'statistics': 350, 'results-table': 400 }
}
```

**Storage Keys:**
- `prefs:automobiles:panelOrder`
- `prefs:automobiles:collapsedPanels`
- `prefs:automobiles:panelHeights` *(new)*

---

## File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `automobile-discover.component.ts` | **Rewrite** | Template-driven CDK drag-drop with `@switch` |
| `automobile-panel-definitions.ts` | **Simplify** | Remove complex definition, add defaultHeight |
| `collapsible-panel-wrapper.component.ts` | **Enhance** | Add resize handle, height management |
| `panel-registry.service.ts` | **Delete** | No longer needed |
| `user-preferences.service.ts` | **Enhance** | Add sync getters, panel heights, remove dead code |

---

## Template Structure

```html
<div class="discover-container">
  <header>Automobile Discovery</header>

  <div class="panel-stack"
       cdkDropList
       cdkScrollable
       [cdkDropListData]="panelOrder"
       (cdkDropListDropped)="onPanelDrop($event)">

    @for (panelId of panelOrder; track panelId) {
      <div class="panel-container" cdkDrag>
        @switch (panelId) {
          @case ('query-control') {
            <app-collapsible-panel-wrapper
              panelId="query-control"
              title="Query Control"
              [defaultCollapsed]="true"
              [defaultHeight]="80"
              (heightChange)="onPanelHeightChange('query-control', $event)">
              <app-query-control
                [domainConfig]="domainConfig"
                (urlParamsChange)="onUrlParamsChange($event)"
                (clearAllFilters)="onClearAllFilters()">
              </app-query-control>
            </app-collapsible-panel-wrapper>
          }
          @case ('statistics') {
            <app-collapsible-panel-wrapper
              panelId="statistics"
              title="Statistics"
              [defaultCollapsed]="false"
              [defaultHeight]="300"
              (heightChange)="onPanelHeightChange('statistics', $event)">
              <!-- Optional: internal splitter for side-by-side charts -->
              <p-splitter stateKey="stats-internal-splitter">
                <ng-template pTemplate>
                  <app-statistics-panel-2 ... />
                </ng-template>
              </p-splitter>
            </app-collapsible-panel-wrapper>
          }
          <!-- More cases... -->
        }
      </div>
    }
  </div>
</div>
```

---

## CSS Requirements

```css
.panel-stack {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  overflow-y: auto;
  height: 100%;
}

/* CDK drag feedback */
.cdk-drag-preview {
  box-shadow: 0 5px 15px rgba(0,0,0,0.3);
  opacity: 0.9;
}

.cdk-drag-placeholder {
  opacity: 0.3;
  background: #3c3c3c;
  border: 2px dashed #666;
}

.cdk-drag-animating {
  transition: transform 250ms ease;
}

.panel-stack.cdk-drop-list-dragging .panel-container:not(.cdk-drag-placeholder) {
  transition: transform 250ms ease;
}

/* Resize handle */
.resize-handle {
  height: 6px;
  background: transparent;
  cursor: ns-resize;
  transition: background 0.2s;

  &:hover {
    background: var(--primary-color, #007bff);
    opacity: 0.5;
  }
}
```

---

## What NOT To Do

1. **Do NOT use PrimeNG Splitter as the outer panel container**
   - Cannot combine with CDK drag-drop reordering
   - Fixed panel count conflicts with dynamic show/hide

2. **Do NOT use `setAttribute('cdkDrag', '')` on dynamically created elements**
   - Angular directives require compiler processing
   - DOM attributes alone do nothing

3. **Do NOT track by `$index` in `@for`**
   - Causes DOM recreation during reorder
   - Track by stable ID instead

4. **Do NOT subscribe and save in the same operation without `take(1)` or synchronous getter**
   - Creates infinite loop with BehaviorSubject

5. **Do NOT over-engineer with ngComponentOutlet for 6 panels**
   - The explicit `@switch` is appropriate at this scale
   - Reassess if panel count exceeds 15

6. **Do NOT forget `cdkScrollable` on scrollable containers**
   - Required for auto-scroll during drag near edges

---

## Success Criteria

| Criterion | Measurable Target |
|-----------|-------------------|
| Collapse frees space | Other panels visibly expand when one collapses |
| Drag-drop reorder works | Panels can be reordered via handle |
| Drag-to-resize works | Panel height adjusts when dragging bottom edge |
| Order persists | Refresh page, order preserved |
| Collapsed state persists | Refresh page, collapse states preserved |
| Panel heights persist | Refresh page, custom heights preserved |
| New panels handled | Adding a panel appears at natural position |
| Internal splits work | Panels with Splitter resize independently |
| Build succeeds | `ng build` completes without errors |
| No regressions | All existing panel functionality works |

---

## Open Questions

1. **Should Dockview panel be removed entirely?**
   - Research indicates it's redundant with GoldenLayout
   - Needs confirmation before removal

2. **Should agriculture domain adopt the same pattern?**
   - Currently uses a completely different approach
   - Consistency would be beneficial

3. **Should UserPreferencesService move to Angular Signals?**
   - Would eliminate BehaviorSubject infinite loop risk
   - Requires Angular 16+ and broader signals adoption

4. **What is the minimum panel height?**
   - Suggested: 50px (enough for header)
   - Needs UX confirmation

5. **Should resize handle be always visible or appear on hover?**
   - Always visible: better discoverability
   - Hover only: cleaner appearance
   - Needs UX confirmation

---

## References

- [CDK-DRAG-DROP-RESEARCH.md](../.planning/CDK-DRAG-DROP-RESEARCH.md) - Directive requirements, handle pattern
- [PANEL-REGISTRY-RESEARCH.md](../.planning/PANEL-REGISTRY-RESEARCH.md) - Registry removal rationale
- [COMPONENT-RENDERING-RESEARCH.md](../.planning/COMPONENT-RENDERING-RESEARCH.md) - @switch vs ngComponentOutlet comparison
- [PREFERENCE-PERSISTENCE-RESEARCH.md](../.planning/PREFERENCE-PERSISTENCE-RESEARCH.md) - Save patterns, infinite loop prevention
- [PrimeNG Splitter Documentation](https://primeng.org/splitter) - Official component docs
- [PrimeNG Splitter Properties](https://www.geeksforgeeks.org/angular-primeng-splitter-properties/) - Property reference
- [PrimeNG Splitter Events](https://www.geeksforgeeks.org/angular-primeng-splitter-events/) - Event reference
- [Angular CDK Drag Drop with PrimeNG Splitter](https://stackblitz.com/edit/stackblitz-starters-m3bb4p) - Integration example
