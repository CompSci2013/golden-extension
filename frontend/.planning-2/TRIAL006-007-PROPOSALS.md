# Trial 006 & 007: Panel Resize → Child Content Height Propagation Fix

## Problem Statement

When user drags the CollapsiblePanelWrapper resize handle to make the panel taller:
- The outer panel container grows (CSS height changes)
- The inner StatisticsPanel2Component does NOT grow to fill the new space
- The BaseChartComponents inside do NOT resize

**Root cause**: No signal propagates from panel resize → child components. Window resize events don't fire during panel drag-resize.

---

## Root Cause Analysis

The height propagation breaks at **two points**:

### Break Point 1: StatisticsPanel2 `:host`

Angular components are inline by default. When CollapsiblePanelWrapper's `.panel-content` grows with `flex: 1`, the `<app-statistics-panel-2>` element inside doesn't inherit that height.

### Break Point 2: Fixed Chart Height

In `statistics-panel-2.component.scss:110-113`:
```scss
app-base-chart {
  display: block;
  height: 300px;  // ❌ HARDCODED - ignores parent height
}
```

### Break Point 3: No Resize Signal

When the panel resize handle is dragged, `window:resize` events don't fire. BaseChartComponent only listens to `window:resize` for calling `Plotly.Plots.resize()`.

---

## CSS/Component Height Chain Analysis

| Component | Element | Height CSS | Issue |
|-----------|---------|------------|-------|
| **CollapsiblePanelWrapper** | `.collapsible-panel` | `[style.height.px]="currentHeight"` | ✅ Explicit px |
| **CollapsiblePanelWrapper** | `.panel-content` | `flex: 1` | ✅ Grows to fill |
| **StatisticsPanel2** | `:host` | **No height defined** | ❌ Break |
| **StatisticsPanel2** | `.statistics-content` | `padding: 0.5rem` (no height) | ❌ No height |
| **StatisticsPanel2** | `.chart-grid` | `min-height: 200px` | ❌ No flex |
| **StatisticsPanel2** | `.chart-box > app-base-chart` | `height: 300px` | ❌ **FIXED** |
| **BaseChart** | `.chart-wrapper` | `height: 100%` | ✅ OK |
| **BaseChart** | `.chart-container` | `flex: 1; min-height: 300px` | ✅ OK |

---

## Proposal A: Pure CSS + Event Signal (Trial 006)

### Approach

Fix the CSS height chain and dispatch a custom resize event when panel resize completes.

### Changes Required

#### 1. StatisticsPanel2 - Add `:host` height propagation

**File**: `frontend/src/framework/components/statistics-panel-2/statistics-panel-2.component.scss`

```scss
:host {
  display: block;
  height: 100%;
}

.statistics-content {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.chart-grid {
  flex: 1;
  min-height: 200px;
  // Remove any fixed height constraints
}

.chart-box {
  // Change from fixed to flexible
  app-base-chart {
    display: block;
    height: 100%;  // Changed from 300px
    min-height: 200px;
  }
}
```

#### 2. BaseChartComponent - Listen for custom resize events

**File**: `frontend/src/framework/components/base-chart/base-chart.component.ts`

```typescript
// Add alongside existing window:resize listener
@HostListener('window:panel-resize')
onPanelResize(): void {
  if (this.plotlyElement) {
    Plotly.Plots.resize(this.plotlyElement);
  }
}
```

#### 3. CollapsiblePanelWrapper - Dispatch resize event on mouseup

**File**: `frontend/src/framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component.ts`

```typescript
// In onMouseUp callback
const onMouseUp = () => {
  // ... existing code ...

  // Dispatch custom event for child components
  window.dispatchEvent(new CustomEvent('panel-resize'));
};
```

### Pros
- Minimal changes (3 files, ~20 lines)
- Surgical fix addressing root cause
- No new dependencies
- Preserves current architecture

### Cons
- CSS height percentages require careful chain management
- Custom event pattern is less standard than ResizeObserver

---

## Proposal B: Dockview Integration (Trial 007)

### Approach

Re-introduce DockviewStatisticsPanelComponent for the statistics panels, with dynamic height instead of hardcoded 400px.

### Key Changes

#### 1. DockviewStatisticsPanelComponent - Dynamic height

**File**: `frontend/src/framework/components/dockview-statistics-panel/dockview-statistics-panel.component.scss`

```scss
.dockview-statistics-container {
  width: 100%;
  height: 100%;  // Changed from 400px - inherits from parent
  position: relative;
}

.dockview-wrapper {
  width: 100%;
  height: 100%;
  // Remove min-height: 400px
}
```

#### 2. Update automobile-discover.component.ts

Replace `StatisticsPanel2Component` with `DockviewStatisticsPanelComponent` in the statistics panels.

#### 3. Dockview Configuration

Ensure `disableFloatingGroups: true` remains set to prevent conflicts with custom PopOutManagerService.

### Pros
- Dockview handles resize propagation automatically
- Built-in resize events trigger Plotly updates
- Battle-tested panel management library

### Cons
- More complex integration
- Requires careful handling of existing popout service
- Dockview adds bundle size

---

## Functionality Preservation Checklist

Both proposals MUST preserve:

| Feature | Description |
|---------|-------------|
| Panel collapse/expand | Toggle via header button |
| Panel drag-drop reordering | CDK drag-drop with handle |
| Panel resize persistence | Heights saved via UserPreferencesService |
| Chart pop-out | Via custom PopOutManagerService |
| Chart drag-drop reordering | Within StatisticsPanel2 |
| Plotly chart interactions | Click, select, highlight mode |
| URL-First architecture | All state flows through URL |
| Pop-out synchronization | BroadcastChannel state sync |

---

## Implementation Plan

### Trial 006 (Proposal A)
1. Apply CSS fixes to StatisticsPanel2
2. Add custom event listener to BaseChartComponent
3. Dispatch event from CollapsiblePanelWrapper
4. Test resize behavior
5. Commit

### Trial 007 (Proposal B)
1. Create branch from trial006
2. Update DockviewStatisticsPanelComponent for dynamic height
3. Integrate into automobile-discover.component.ts
4. Test resize behavior with Dockview
5. Commit

---

## Files Affected

### Trial 006
- `frontend/src/framework/components/statistics-panel-2/statistics-panel-2.component.scss`
- `frontend/src/framework/components/base-chart/base-chart.component.ts`
- `frontend/src/framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component.ts`

### Trial 007
- `frontend/src/framework/components/dockview-statistics-panel/dockview-statistics-panel.component.scss`
- `frontend/src/framework/components/dockview-statistics-panel/dockview-statistics-panel.component.ts`
- `frontend/src/app/features/automobile/automobile-discover/automobile-discover.component.ts`
