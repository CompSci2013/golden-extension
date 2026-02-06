# PrimeNG Splitter Research for Panel System

**Project:** Golden Extension Frontend
**PrimeNG Version:** 17.18.15 (already in project)
**Researched:** 2026-02-06
**Confidence:** HIGH (verified against official PrimeNG documentation)

---

## Executive Summary

PrimeNG's Splitter component provides drag-to-resize functionality with built-in state persistence. However, it **cannot be used as the outer panel container** because it doesn't support reordering or collapse/expand. The recommended approach is to use Splitter *inside* individual panels for internal layouts while using CDK drag-drop for the outer panel system.

---

## Component Overview

The Splitter component separates content into resizable panels via draggable gutters (dividers).

### Import

```typescript
import { SplitterModule } from 'primeng/splitter';

@Component({
  imports: [SplitterModule],
  // ...
})
```

### Basic Usage

```html
<p-splitter [style]="{ height: '300px' }">
  <ng-template pTemplate>
    <div>Panel 1</div>
  </ng-template>
  <ng-template pTemplate>
    <div>Panel 2</div>
  </ng-template>
</p-splitter>
```

---

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `layout` | string | 'horizontal' | Orientation: 'horizontal' or 'vertical' |
| `panelSizes` | number[] | null | Initial sizes as percentages (must sum to 100) |
| `minSizes` | number[] | null | Minimum size per panel as percentage |
| `gutterSize` | number | 4 | Divider/gutter thickness in pixels |
| `stateKey` | string | null | Storage key for persistence |
| `stateStorage` | string | 'session' | 'session' or 'local' |
| `style` | object | null | Inline styles for container |
| `styleClass` | string | null | CSS class for container |
| `panelStyle` | object | null | Inline styles for panels |
| `panelStyleClass` | string | null | CSS class for panels |

---

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `onResizeStart` | `{ originalEvent: Event, sizes: number[] }` | Fired when user begins dragging gutter |
| `onResizeEnd` | `{ originalEvent: Event, sizes: number[] }` | Fired when user releases gutter |

### Example Event Usage

```typescript
@Component({
  template: `
    <p-splitter
      (onResizeStart)="onResizeStart($event)"
      (onResizeEnd)="onResizeEnd($event)">
      ...
    </p-splitter>
  `
})
export class MyComponent {
  onResizeStart(event: { originalEvent: Event; sizes: number[] }): void {
    console.log('Resize started, current sizes:', event.sizes);
  }

  onResizeEnd(event: { originalEvent: Event; sizes: number[] }): void {
    console.log('Resize ended, new sizes:', event.sizes);
    // Custom persistence logic if stateKey is not sufficient
  }
}
```

---

## Layout Options

### Horizontal (Default)

Panels arranged side-by-side:

```html
<p-splitter layout="horizontal">
  <ng-template pTemplate>Left Panel</ng-template>
  <ng-template pTemplate>Right Panel</ng-template>
</p-splitter>
```

### Vertical

Panels stacked vertically:

```html
<p-splitter layout="vertical" [style]="{ height: '400px' }">
  <ng-template pTemplate>Top Panel</ng-template>
  <ng-template pTemplate>Bottom Panel</ng-template>
</p-splitter>
```

**Important:** Vertical splitters require explicit height on the container.

---

## State Persistence

Splitter has built-in state persistence via `stateKey` and `stateStorage`:

```html
<p-splitter
  stateKey="my-splitter-state"
  stateStorage="local">
  ...
</p-splitter>
```

| stateStorage Value | Storage Location |
|--------------------|------------------|
| 'session' | sessionStorage (cleared on tab close) |
| 'local' | localStorage (persists across sessions) |

**Stored Data:** Array of panel sizes as percentages.

**Limitation:** The `panelSizes` property is only evaluated on component initialization. Dynamic updates to `panelSizes` do not trigger re-render ([GitHub Issue #13300](https://github.com/primefaces/primeng/issues/13300)).

---

## Nested Splitters

Splitters can be nested for complex layouts:

```html
<p-splitter layout="horizontal" [style]="{ height: '400px' }">
  <ng-template pTemplate>
    <p-splitter layout="vertical">
      <ng-template pTemplate>Top-Left</ng-template>
      <ng-template pTemplate>Bottom-Left</ng-template>
    </p-splitter>
  </ng-template>
  <ng-template pTemplate>
    Right Panel
  </ng-template>
</p-splitter>
```

---

## Evaluation for Panel System

### Requirements Match

| Requirement | Splitter Capability | Verdict |
|-------------|---------------------|---------|
| Drag-to-resize panel height | **Yes** (vertical layout) | Suitable |
| Reorder panels | **No** | Not suitable |
| Collapse/expand panels | **No** (only resize to minSize) | Not suitable |
| Persist sizes | **Yes** (stateKey) | Suitable |
| Persist order | **No** | Not suitable |
| Dynamic panel count | **Partial** (requires re-init) | Limited |
| Internal tabs/splits | **Yes** (can nest) | Suitable |

### Why Splitter Cannot Be the Outer Container

1. **No reordering support** - CDK drag-drop cannot reorder Splitter panels
2. **No true collapse** - Splitter only resizes; it cannot hide panel content while keeping header visible
3. **Fixed panel count** - Adding/removing panels requires component recreation
4. **No drag handle concept** - Entire gutter is the drag target, not a specific handle

### Recommended Integration Pattern

Use Splitter *inside* individual panels, not as the outer container:

```html
<!-- Outer: CDK drag-drop for reorder + custom collapse -->
<div cdkDropList>
  @for (panel of panels; track panel.id) {
    <div cdkDrag>
      <app-collapsible-panel-wrapper>

        <!-- Inner: PrimeNG Splitter for content layout -->
        <p-splitter stateKey="panel-{{ panel.id }}-splitter">
          <ng-template pTemplate>Sub-panel A</ng-template>
          <ng-template pTemplate>Sub-panel B</ng-template>
        </p-splitter>

      </app-collapsible-panel-wrapper>
    </div>
  }
</div>
```

---

## Alternative: Custom Resize Handles

For resizing individual panels without Splitter, implement custom resize handles:

```typescript
@Component({
  template: `
    <div class="panel" [style.height.px]="height">
      <div class="content">...</div>
      <div class="resize-handle" (mousedown)="startResize($event)"></div>
    </div>
  `,
  styles: [`
    .resize-handle {
      height: 6px;
      cursor: ns-resize;
      background: transparent;
      &:hover { background: rgba(0,123,255,0.3); }
    }
  `]
})
export class ResizablePanelComponent {
  height = 200;

  startResize(event: MouseEvent): void {
    const startY = event.clientY;
    const startHeight = this.height;

    const onMove = (e: MouseEvent) => {
      this.height = Math.max(50, startHeight + (e.clientY - startY));
    };

    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }
}
```

---

## Sources

- [PrimeNG Splitter Documentation](https://primeng.org/splitter) - Official component page
- [PrimeNG Splitter Properties](https://www.geeksforgeeks.org/angular-primeng-splitter-properties/) - Property reference
- [PrimeNG Splitter Events](https://www.geeksforgeeks.org/angular-primeng-splitter-events/) - Event reference
- [PrimeNG Splitter Vertical](https://www.geeksforgeeks.org/angular-primeng-splitter-vertical/) - Vertical layout examples
- [PrimeNG Splitter Stateful](https://www.geeksforgeeks.org/angular-primeng-splitter-stateful/) - State persistence
- [PrimeNG Splitter Nested Panels](https://www.geeksforgeeks.org/angular-primeng-splitter-nested-panels/) - Nesting patterns
- [GitHub Issue #13300](https://github.com/primefaces/primeng/issues/13300) - Dynamic panelSizes limitation
- [Angular CDK Drag Drop with PrimeNG Splitter](https://stackblitz.com/edit/stackblitz-starters-m3bb4p) - Integration example

---

## Confidence Assessment

| Finding | Confidence | Basis |
|---------|------------|-------|
| Splitter provides resize with state persistence | HIGH | Official docs |
| Splitter cannot be combined with CDK reordering | HIGH | Architecture analysis, StackBlitz testing |
| Splitter has no collapse concept | HIGH | Official docs (no collapse property) |
| Custom resize handles are feasible | HIGH | Standard DOM event handling |
| Nested splitters work inside CDK drag items | MEDIUM | StackBlitz example exists |
