# Automobile Discovery Page

The Automobile Discovery page provides a flexible, customizable panel layout system using Angular CDK drag-drop. Users can reorder, resize, collapse, and pop-out panels to create their preferred workspace.

## Panel Layout System

### How Panels Are Arranged

Panels are arranged in a vertical stack with drag-drop reordering:

```
+------------------------------------------------------------------+
|                     Automobile Discovery                          |
|                                        [X results] [Reset Button] |
+------------------------------------------------------------------+
|  [≡] Query Control                              [▼] [↗]          |
|  +------------------------------------------------------------+  |
|  | Filter controls and search options                          |  |
|  +------------------------------------------------------------+  |
+------------------------------------------------------------------+
|  [≡] Manufacturer-Model Picker                  [▼] [↗]          |
|  +------------------------------------------------------------+  |
|  | Hierarchical selection tree                                 |  |
|  +------------------------------------------------------------+  |
|  [resize handle]                                                  |
+------------------------------------------------------------------+
|  [≡] Statistics                                 [▲] [↗]          |
|  +------------------------------------------------------------+  |
|  | Charts showing Manufacturer and Top Models data             |  |
|  +------------------------------------------------------------+  |
|  [resize handle]                                                  |
+------------------------------------------------------------------+
|  ... more panels ...                                              |
+------------------------------------------------------------------+
```

- **[≡]**: Drag handle - grab to reorder panels
- **[▼/▲]**: Collapse/expand toggle
- **[↗]**: Pop-out to separate window
- **[resize handle]**: Drag to resize panel height

### Default Panel Configuration

| Panel | Description |
|-------|-------------|
| **Query Control** | Filter controls and "Clear All" button |
| **Manufacturer-Model Picker** | Hierarchical selection tree for filtering |
| **Statistics** | Charts showing Manufacturer and Top Models data |
| **Vehicles by Body Class** | Bar chart of vehicles grouped by body class |
| **Vehicles by Year** | Bar chart of vehicles grouped by year |
| **Results Table** | Data grid showing filtered results |

## User Interactions

### Reordering Panels

1. **Grab the drag handle**: Click and hold the hamburger icon (≡) on the left side of any panel header
2. **Drag to new position**: Move the panel up or down in the stack
3. **Release to drop**: The panel snaps into its new position
4. **Automatic save**: Your panel order is saved and restored on next visit

### Resizing Panels

1. **Hover over resize handle**: A thin bar appears at the bottom of each expanded panel
2. **Drag up or down**: Adjust the panel height
3. **Minimum height enforced**: Panels cannot be resized below their minimum height
4. **Automatic save**: Panel heights are persisted across sessions

### Collapsing/Expanding Panels

1. **Click the chevron**: Toggle button (▼/▲) in the panel header
2. **Collapsed state**: Panel shrinks to just its header, freeing vertical space
3. **Automatic save**: Collapsed states are remembered

### Pop-out Windows

Certain panels support **pop-out** functionality for multi-monitor workflows:

1. Look for the **pop-out icon** (↗) in the panel header
2. Click the icon to open that panel in a separate browser window
3. The pop-out window stays synchronized with the main application
4. Close the pop-out window to return the panel to the main layout

**Note**: Pop-outs require browser pop-up permissions. If blocked, you'll see a warning notification.

## Layout Persistence

Your layout customizations are **automatically saved** and restored:

- Panel order (drag-drop arrangement)
- Panel heights (resize adjustments)
- Collapsed/expanded states

To **reset to the default layout**, click the refresh icon button in the page header (next to the results count).

## Technical Implementation

### Component Architecture

```
AutomobileDiscoverComponent
├── CollapsiblePanelWrapper (for each panel)
│   ├── QueryControlComponent
│   ├── BasePickerComponent
│   ├── StatisticsPanel2Component
│   ├── BaseChartComponent (Body Class)
│   ├── BaseChartComponent (Year)
│   └── DynamicResultsTableComponent
├── CDK DragDropModule (reordering)
└── PopOutManagerService (pop-out windows)
```

### Key Files

| File | Purpose |
|------|---------|
| `automobile-discover.component.ts` | Main component with inline template and CDK drag-drop |
| `automobile-discover.component.scss` | Container and responsive styles |
| `automobile-panel-definitions.ts` | Panel metadata (titles, heights, defaults) |
| `collapsible-panel-wrapper.component.ts` | Reusable panel wrapper with collapse/resize |
| `user-preferences.service.ts` | Layout persistence via localStorage/API |

### Adding a New Panel

1. **Add metadata** to `automobile-panel-definitions.ts`:
   ```typescript
   'new-panel-id': {
     title: 'New Panel Title',
     defaultCollapsed: false,
     defaultHeight: 250,
     minHeight: 150,
     showPopOut: true
   }
   ```

2. **Add to default order** in `AUTOMOBILE_DEFAULT_PANEL_ORDER`:
   ```typescript
   export const AUTOMOBILE_DEFAULT_PANEL_ORDER = [
     // ... existing panels ...
     'new-panel-id'
   ] as const;
   ```

3. **Add @case block** in the component template:
   ```typescript
   @case ('new-panel-id') {
     <app-collapsible-panel-wrapper
       panelId="new-panel-id"
       [title]="getTitle('new-panel-id')"
       [showPopOut]="true"
       [defaultCollapsed]="getDefaultCollapsed('new-panel-id')"
       [defaultHeight]="getDefaultHeight('new-panel-id')"
       [minHeight]="getMinHeight('new-panel-id')"
       [isPoppedOut]="isPanelPoppedOut('new-panel-id')"
       (popOutClick)="popOutPanel($event, 'new-panel-type')">
       <app-new-panel
         [someInput]="someValue"
         (someOutput)="handleOutput($event)">
       </app-new-panel>
     </app-collapsible-panel-wrapper>
   }
   ```

4. **Import the component** in the imports array and add import statement.

5. **Add event handlers** if the panel emits outputs.

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Layout not restoring | Clear localStorage: `localStorage.removeItem('prefs:automobiles:panelOrder')` |
| Panels not rendering | Check browser console for component creation errors |
| Drag/drop not working | Ensure you're dragging from the drag handle (≡), not panel content |
| Pop-out blocked | Allow pop-ups for this site in browser settings |
| Resize not working | Ensure panel is expanded (not collapsed) |
