# Investigation Prompt: Panel Resize → Child Content Height Propagation

## Current State (All Working - Must Preserve)

1. **CollapsiblePanelWrapperComponent** - Custom wrapper providing:
   - Collapse/expand toggle
   - Drag handle for panel reordering (CDK drag-drop)
   - Resize handle at bottom for height adjustment
   - Pop-out button
   - Height persistence via UserPreferencesService

2. **StatisticsPanel2Component** - Contains multiple BaseChartComponents:
   - Internal CDK drag-drop for reordering charts within the panel
   - Charts can be individually popped out
   - Currently renders charts side-by-side

3. **BaseChartComponent** - Plotly wrapper:
   - `responsive: true` in Plotly config
   - `@HostListener('window:resize')` triggers `Plotly.Plots.resize()`
   - Charts respond to window resize events

## The Problem

When user drags the CollapsiblePanelWrapper resize handle to make the panel taller:
- The outer panel container grows (CSS height changes)
- The inner StatisticsPanel2Component does NOT grow to fill the new space
- The BaseChartComponents inside do NOT resize

**Root cause**: No signal propagates from panel resize → child components. Window resize events don't fire during panel drag-resize.

## Investigation Needed

1. **Read the CSS chain**:
   - `CollapsiblePanelWrapperComponent` styles (`.panel-content` class)
   - `StatisticsPanel2Component` styles (host element, chart grid)
   - `BaseChartComponent` styles (chart container)

2. **Understand the height flow**:
   - Does `.panel-content` have `height: 100%` or `flex: 1`?
   - Does StatisticsPanel2 host have height constraints?
   - What determines BaseChartComponent's rendered height?

3. **Identify the break point**:
   - Where does height stop propagating down the component tree?

## Constraint

**Do NOT break existing functionality:**
- Panel collapse/expand
- Panel drag-drop reordering
- Panel resize persistence
- Chart pop-out
- Chart drag-drop reordering within StatisticsPanel2
- Plotly chart interactions (click, select, highlight mode)

## Desired Outcome

When panel is resized taller → child charts automatically use the additional vertical space.

## Key Files to Read

- `frontend/src/framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component.ts`
- `frontend/src/framework/components/statistics-panel-2/statistics-panel-2.component.ts`
- `frontend/src/framework/components/statistics-panel-2/statistics-panel-2.component.scss`
- `frontend/src/framework/components/statistics-panel-2/statistics-panel-2.component.html`
- `frontend/src/framework/components/base-chart/base-chart.component.ts`
- `frontend/src/framework/components/base-chart/base-chart.component.scss`
- `frontend/src/framework/components/base-chart/base-chart.component.html`
