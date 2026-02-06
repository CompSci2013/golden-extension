# Trial 004 Design Document: Reorderable Collapsible Panel System

**Version:** 1.0
**Date:** 2026-02-06
**Status:** DRAFT - Pending Approval

---

## Problem Statement

The automobile discover page needs:
1. **Collapsible panels** that truly free vertical space when collapsed
2. **Drag-drop reordering** of panels via a handle
3. **Persistence** of panel order and collapsed state to user preferences
4. **Easy panel addition** without excessive boilerplate

Previous trials (001-003) used GoldenLayout, which constrained panels to fixed container sizes, preventing true collapse behavior.

---

## Design Synthesis

This design synthesizes findings from four research documents:
- [CDK-DRAG-DROP-RESEARCH.md](CDK-DRAG-DROP-RESEARCH.md)
- [PANEL-REGISTRY-RESEARCH.md](PANEL-REGISTRY-RESEARCH.md)
- [COMPONENT-RENDERING-RESEARCH.md](COMPONENT-RENDERING-RESEARCH.md)
- [PREFERENCE-PERSISTENCE-RESEARCH.md](PREFERENCE-PERSISTENCE-RESEARCH.md)

---

## Architecture Decision Record

### Decision 1: Remove GoldenLayout

**Context:** GoldenLayout wraps panels in fixed containers, preventing collapse from freeing space.

**Decision:** Replace GoldenLayout with a native CSS flexbox vertical stack.

**Rationale:**
- Flexbox naturally allows children to collapse and expand
- GoldenLayout adds complexity without benefit for this use case
- Individual panels can still use GoldenLayout internally if tabs/splits are needed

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

### Decision 3: Remove PanelRegistryService (Simplify)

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
  'query-control': { title: 'Query Control', defaultCollapsed: true },
  'statistics': { title: 'Statistics', defaultCollapsed: false },
  // ... etc
} as const;

export const AUTOMOBILE_DEFAULT_PANEL_ORDER = Object.keys(AUTOMOBILE_PANELS);
```

---

### Decision 4: Add Synchronous Getters to UserPreferencesService

**Context:** Current code uses `take(1)` pattern which is verbose and error-prone.

**Decision:** Add `getCurrentPanelOrder()` and `getCurrentCollapsedPanels()` methods.

**Rationale:**
- BehaviorSubject already stores current value - expose it
- Eliminates risk of infinite loops from subscription-based saves
- Reduces code from 5 lines to 1 line per save operation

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

### Decision 5: Keep CollapsiblePanelWrapperComponent

**Context:** Existing component handles collapse, drag handle, and pop-out.

**Decision:** Keep as-is with minor styling refinements.

**Changes:**
- Ensure `cdkDragHandle` is properly imported and applied
- Content projection (`<ng-content>`) works correctly with `@switch` approach

---

## Component Architecture

```
AutomobileDiscoverComponent
├── <div cdkDropList>
│   └── @for (panelId of panelOrder; track panelId)
│       └── <div cdkDrag>
│           └── @switch (panelId)
│               ├── @case ('query-control')
│               │   └── <CollapsiblePanelWrapper>
│               │       └── <QueryControlComponent />
│               ├── @case ('statistics')
│               │   └── <CollapsiblePanelWrapper>
│               │       └── <StatisticsPanel2Component />
│               └── ... more cases
└── UserPreferencesService (persistence)
```

---

## File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `automobile-discover.component.ts` | **Rewrite** | Template-driven CDK drag-drop with `@switch` |
| `automobile-panel-definitions.ts` | **Simplify** | Remove complex definition, keep simple metadata |
| `collapsible-panel-wrapper.component.ts` | **Minor** | Verify drag handle works correctly |
| `panel-registry.service.ts` | **Delete** | No longer needed |
| `user-preferences.service.ts` | **Enhance** | Add synchronous getters |

---

## Template Structure

```html
<div class="discover-container">
  <header>Automobile Discovery</header>

  <div class="panel-stack" cdkDropList
       [cdkDropListData]="panelOrder"
       (cdkDropListDropped)="onPanelDrop($event)">

    @for (panelId of panelOrder; track panelId) {
      <div class="panel-container" cdkDrag>
        @switch (panelId) {
          @case ('query-control') {
            <app-collapsible-panel-wrapper
              panelId="query-control"
              title="Query Control"
              [defaultCollapsed]="true">
              <app-query-control
                [domainConfig]="domainConfig"
                (urlParamsChange)="onUrlParamsChange($event)"
                (clearAllFilters)="onClearAllFilters()">
              </app-query-control>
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
```

---

## Persistence Flow

```
┌──────────────────┐     ┌────────────────────────┐     ┌─────────────┐
│ User drags panel │ ──▶ │ moveItemInArray()      │ ──▶ │ Re-render   │
│                  │     │ savePanelOrder()       │     │ via @for    │
└──────────────────┘     └────────────────────────┘     └─────────────┘

┌──────────────────┐     ┌────────────────────────┐     ┌─────────────┐
│ Page loads       │ ──▶ │ getPanelOrder()        │ ──▶ │ Merge with  │
│                  │     │ from localStorage      │     │ defaults    │
└──────────────────┘     └────────────────────────┘     └─────────────┘
```

---

## What NOT To Do

1. **Do NOT use `setAttribute('cdkDrag', '')` on dynamically created elements**
   - Angular directives require compiler processing
   - DOM attributes alone do nothing

2. **Do NOT track by `$index` in `@for`**
   - Causes DOM recreation during reorder
   - Track by stable ID instead

3. **Do NOT subscribe and save in the same operation without `take(1)` or synchronous getter**
   - Creates infinite loop with BehaviorSubject

4. **Do NOT over-engineer with ngComponentOutlet for 6 panels**
   - The explicit `@switch` is appropriate at this scale
   - Reassess if panel count exceeds 15

5. **Do NOT remove Dockview dependencies from package.json yet**
   - It may be used elsewhere; verify before removal

---

## Success Criteria

| Criterion | Measurable Target |
|-----------|-------------------|
| Collapse frees space | Other panels visibly expand when one collapses |
| Drag-drop works | Panels can be reordered via handle |
| Order persists | Refresh page, order preserved |
| Collapsed state persists | Refresh page, collapse states preserved |
| New panels handled | Adding a panel appears at natural position |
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

---

## References

- [CDK-DRAG-DROP-RESEARCH.md](CDK-DRAG-DROP-RESEARCH.md) - Directive requirements, handle pattern
- [PANEL-REGISTRY-RESEARCH.md](PANEL-REGISTRY-RESEARCH.md) - Registry removal rationale
- [COMPONENT-RENDERING-RESEARCH.md](COMPONENT-RENDERING-RESEARCH.md) - @switch vs ngComponentOutlet comparison
- [PREFERENCE-PERSISTENCE-RESEARCH.md](PREFERENCE-PERSISTENCE-RESEARCH.md) - Save patterns, infinite loop prevention
