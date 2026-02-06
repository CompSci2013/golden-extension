# Automobile Discovery Page

The Automobile Discovery page uses **GoldenLayout 2.x** to provide a flexible, customizable panel layout system. Users can drag, drop, resize, and rearrange panels to create their preferred workspace.

## Panel Layout System

### How GoldenLayout Arranges Items

GoldenLayout organizes content using a hierarchical structure of **rows**, **columns**, and **stacks**:

```
+------------------------------------------------------------------+
|                          Column (root)                            |
|  +------------------------------------------------------------+  |
|  |                      Row (Query Control)                    |  |
|  +------------------------------------------------------------+  |
|  +------------------------------------------------------------+  |
|  |                       Row (Charts Area)                     |  |
|  |  +------------------------+  +---------------------------+  |  |
|  |  |    Stack (Statistics)  |  |    Column (Charts)        |  |  |
|  |  |  [Tab1] [Tab2]         |  |  +---------------------+  |  |  |
|  |  |  +-----------------+   |  |  |  Body Class Chart   |  |  |  |
|  |  |  | Active Panel    |   |  |  +---------------------+  |  |  |
|  |  |  +-----------------+   |  |  |  Year Chart         |  |  |  |
|  |  +------------------------+  |  +---------------------+  |  |  |
|  |                              +---------------------------+  |  |
|  +------------------------------------------------------------+  |
|  +------------------------------------------------------------+  |
|  |                      Row (Bottom Area)                      |  |
|  |  +------------------+  +--------------------------------+   |  |
|  |  | Picker Panel     |  | Results Table                  |   |  |
|  |  +------------------+  +--------------------------------+   |  |
|  +------------------------------------------------------------+  |
+------------------------------------------------------------------+
```

- **Row**: Arranges children horizontally (side by side)
- **Column**: Arranges children vertically (stacked top to bottom)
- **Stack**: Creates tabbed panels where only one is visible at a time

### Default Panel Configuration

| Panel | Description |
|-------|-------------|
| **Query Control** | Filter controls and "Clear All" button |
| **Statistics** | Charts showing Manufacturer and Top Models data |
| **Dockview Statistics** | Alternative statistics view (tabbed with Statistics) |
| **Vehicles by Body Class** | Bar chart of vehicles grouped by body class |
| **Vehicles by Year** | Bar chart of vehicles grouped by year |
| **Manufacturer-Model Picker** | Hierarchical selection tree for filtering |
| **Results Table** | Data grid showing filtered results |

## User Interactions

### Dragging and Dropping Panels

1. **Move a panel**: Click and hold the panel's **tab header**, then drag it to a new location
2. **Drop zones**: As you drag, blue highlight areas indicate valid drop locations:
   - **Tab bar**: Drop on another panel's tab bar to create/join a stack (tabbed view)
   - **Edge zones**: Drop on the top/bottom/left/right edge of a panel to split that area
   - **Center**: Drop in the center to replace or stack with the target panel

3. **Create new rows/columns**: Drag a tab to the edge of any panel to split that space

### Resizing Panels

- **Splitters**: Hover over the border between any two panels to see a resize cursor
- **Drag the splitter** left/right (for columns) or up/down (for rows) to resize adjacent panels
- Splitters turn blue when hovered to indicate they're draggable

### Working with Stacked (Tabbed) Panels

- **Switch tabs**: Click on a tab header to show that panel
- **Reorder tabs**: Drag tabs left/right within the tab bar
- **Unstack a panel**: Drag a tab out of the stack to create a new panel area
- **Close a panel**: Click the X on a closable tab (Query Control cannot be closed)

### Panel Header Controls

Each panel header may include:
- **Maximize button** (square icon): Expand panel to fill the entire layout
- **Close button** (X icon): Remove the panel from the layout (if closable)

## Pop-out Windows

Certain panels support **pop-out** functionality for multi-monitor workflows:

1. Look for the **pop-out icon** (window with arrow) on chart panels
2. Click the icon to open that chart in a separate browser window
3. The pop-out window stays synchronized with the main application
4. Close the pop-out window to return the panel to the main layout

**Note**: Pop-outs require browser pop-up permissions. If blocked, you'll see a warning notification.

## Layout Persistence

Your layout customizations are **automatically saved** and restored:

- Panel positions and sizes
- Tab arrangements
- Splitter positions

To **reset to the default layout**, click the refresh icon button in the page header (next to "X results").

## Technical Implementation

### Component Architecture

```
AutomobileDiscoverComponent
├── GoldenLayout (layout manager)
│   ├── QueryControlComponent
│   ├── StatisticsPanel2Component
│   ├── DockviewStatisticsPanelComponent
│   ├── BaseChartComponent (Body Class)
│   ├── BaseChartComponent (Year)
│   ├── BasePickerComponent
│   └── DynamicResultsTableComponent
└── PopOutManagerService (handles pop-out windows)
```

### Key Files

| File | Purpose |
|------|---------|
| `automobile-discover.component.ts` | Main component with GoldenLayout initialization |
| `automobile-discover.component.html` | Template with GoldenLayout container |
| `automobile-discover.component.scss` | Dark theme styling for GoldenLayout |
| `golden-layout.service.ts` | Service for Angular component registration |
| `user-preferences.service.ts` | Layout persistence via localStorage/API |

### Adding a New Panel

1. Define a new component type constant in `GL_COMPONENT_TYPES`
2. Create a factory method `create*Component()` that:
   - Uses `createComponent()` to instantiate the Angular component
   - Sets inputs via `componentRef.setInput()`
   - Subscribes to outputs via `componentRef.instance.<output>`
3. Add a case in `createPanel()` switch statement
4. Add the panel to `getDefaultLayoutConfig()` in the desired position

### Layout Configuration Structure

```typescript
const layoutConfig: LayoutConfig = {
  root: {
    type: ItemType.column,  // or 'row', 'stack'
    content: [
      {
        type: 'component',
        componentType: 'gl-query-control',  // matches GL_COMPONENT_TYPES
        title: 'Query Control',             // tab header text
        isClosable: false,                  // prevent closing
        componentState: { /* custom data */ }
      },
      {
        type: ItemType.row,
        height: 45,  // percentage of parent
        content: [/* nested items */]
      }
    ]
  },
  header: {
    popout: false  // disable built-in popout (we use custom)
  }
};
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Layout not loading | Clear localStorage: `localStorage.removeItem('prefs:automobiles:goldenLayoutConfig')` |
| Panels not rendering | Check browser console for component creation errors |
| Drag/drop not working | Ensure you're dragging from the tab header, not panel content |
| Pop-out blocked | Allow pop-ups for this site in browser settings |
| Layout reset on refresh | Check that `UserPreferencesService` is saving correctly |
