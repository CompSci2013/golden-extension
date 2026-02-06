# Angular CDK Drag-Drop Research for Vertical Panel Stacks

**Project:** Golden Extension Frontend
**Angular Version:** 17.3.12
**CDK Version:** 17.3.10
**Researched:** 2026-02-06
**Confidence:** HIGH (verified against official Angular documentation and existing codebase patterns)

## Executive Summary

Angular CDK's drag-drop module provides a declarative, directive-based API for implementing drag-and-drop interfaces. The key insight is that `cdkDrag` and related attributes are **Angular directives**, not plain DOM attributes. They must be properly imported and recognized by Angular's compiler to function.

This document covers the patterns for implementing vertical panel stacks with CDK drag-drop, including correct directive usage, drag handles, and integration with Angular 17's `@for` control flow.

---

## 1. How cdkDrag and cdkDropList Work Together

### Core Concept

The CDK drag-drop system has two primary directives:

| Directive | Purpose |
|-----------|---------|
| `cdkDropList` | Container that manages a collection of draggable items |
| `cdkDrag` | Makes an individual element draggable |

### Relationship

```
cdkDropList (container)
  └── cdkDrag (item 1)
  └── cdkDrag (item 2)
  └── cdkDrag (item 3)
```

The `cdkDropList` acts as a "drop zone" - it groups draggable items and manages their reordering. When items are dragged within a `cdkDropList`, they automatically rearrange visually. However, **the data model is NOT automatically updated**.

### Basic Implementation

```typescript
// Component
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-panel-stack',
  standalone: true,
  imports: [CdkDropList, CdkDrag],
  template: `
    <div class="panel-stack" cdkDropList (cdkDropListDropped)="onDrop($event)">
      @for (panel of panels; track panel.id) {
        <div class="panel" cdkDrag>{{ panel.title }}</div>
      }
    </div>
  `
})
export class PanelStackComponent {
  panels = [
    { id: 'panel-1', title: 'Panel 1' },
    { id: 'panel-2', title: 'Panel 2' },
    { id: 'panel-3', title: 'Panel 3' }
  ];

  onDrop(event: CdkDragDrop<any[]>): void {
    // CRITICAL: You must manually update the data model
    moveItemInArray(this.panels, event.previousIndex, event.currentIndex);
  }
}
```

### Key Configuration Inputs

| Input | Description | Default |
|-------|-------------|---------|
| `cdkDropListData` | Data bound to the drop list | undefined |
| `cdkDropListOrientation` | 'vertical' \| 'horizontal' \| 'mixed' | 'vertical' |
| `cdkDropListConnectedTo` | Array of other drop lists this can transfer to | [] |
| `cdkDropListDisabled` | Disables the entire drop list | false |
| `cdkDragData` | Data associated with individual drag item | undefined |
| `cdkDragDisabled` | Disables dragging for this item | false |
| `cdkDragLockAxis` | 'x' \| 'y' - constrains movement | undefined |

### From the Existing Codebase

The project's `AutomobileDiscoverComponent` demonstrates the correct pattern:

```typescript
// automobile-discover.component.ts (lines 84-91)
<div
  class="panel-stack"
  cdkDropList
  [cdkDropListData]="panelOrder"
  (cdkDropListDropped)="onPanelDrop($event)">

  @for (panelId of panelOrder; track panelId) {
    <div class="panel-container" cdkDrag [cdkDragData]="panelId">
      <!-- Panel content -->
    </div>
  }
</div>
```

---

## 2. cdkDrag as an Angular Directive (NOT a DOM Attribute)

### Critical Understanding

`cdkDrag` is an **Angular directive** with the selector `[cdkDrag]`. This is fundamentally different from a plain DOM attribute.

### What This Means

| Aspect | DOM Attribute | Angular Directive |
|--------|---------------|-------------------|
| Processing | Browser ignores unknown attributes | Angular compiler processes it |
| Behavior | Inert - does nothing | Adds drag functionality |
| Requirements | None | Must be imported in component |

### The Common Mistake

```html
<!-- WRONG: cdkDrag is just sitting as an inert DOM attribute -->
<!-- This happens when CdkDrag is not imported -->
<div cdkDrag>Drag me</div>
```

If you add `cdkDrag` to an element but don't import the `CdkDrag` directive, Angular treats it as an unknown attribute. The browser preserves it in the DOM, but **nothing happens** when you try to drag.

### Correct Pattern (Standalone Components)

```typescript
// CORRECT: Import the directive classes
import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-my-component',
  standalone: true,
  imports: [CdkDropList, CdkDrag], // <-- REQUIRED
  template: `
    <div cdkDropList>
      <div cdkDrag>Now this works!</div>
    </div>
  `
})
export class MyComponent {}
```

### Alternative: Import Full Module

```typescript
import { DragDropModule } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-my-component',
  standalone: true,
  imports: [DragDropModule], // Imports all drag-drop directives
  template: `...`
})
export class MyComponent {}
```

### How to Verify Directive Is Active

1. **Check DOM classes**: Active `cdkDrag` elements receive the `cdk-drag` class
2. **Check cursor**: Proper drag items show grab/grabbing cursor
3. **Inspect element**: Angular DevTools shows directive bindings

### From the Existing Codebase

Both patterns are used in the project:

```typescript
// Individual imports (automobile-discover.component.ts, line 12)
import { CdkDragDrop, CdkDropList, CdkDrag, moveItemInArray } from '@angular/cdk/drag-drop';

// Full module import (statistics-panel-2.component.ts, line 27)
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
```

---

## 3. Dynamic Components vs Template-Driven Approaches

### Template-Driven (Recommended for Most Cases)

Template-driven approaches use `@for` loops or `*ngFor` to render draggable items directly in the template.

**Advantages:**
- Simpler implementation
- Angular handles change detection automatically
- CDK directives work out of the box
- Better performance for most use cases

```typescript
@Component({
  template: `
    <div cdkDropList (cdkDropListDropped)="drop($event)">
      @for (item of items; track item.id) {
        <div cdkDrag>{{ item.name }}</div>
      }
    </div>
  `
})
```

### Dynamic Components with ngComponentOutlet

When you need to render different component types dynamically:

```typescript
@Component({
  imports: [CdkDropList, CdkDrag, NgComponentOutlet],
  template: `
    <div cdkDropList (cdkDropListDropped)="drop($event)">
      @for (panel of panels; track panel.id) {
        <div cdkDrag>
          <ng-container *ngComponentOutlet="panel.component; inputs: panel.inputs" />
        </div>
      }
    </div>
  `
})
export class DynamicPanelStack {
  panels = [
    { id: 'a', component: ChartComponent, inputs: { data: chartData } },
    { id: 'b', component: TableComponent, inputs: { rows: tableRows } }
  ];
}
```

**Key Point:** The `cdkDrag` directive goes on the wrapper `<div>`, NOT on the dynamic component itself.

### Dynamic Components with ViewContainerRef

For programmatic component creation:

```typescript
@Component({
  template: `
    <div cdkDropList>
      @for (item of items; track item.id) {
        <div cdkDrag>
          <ng-container #container></ng-container>
        </div>
      }
    </div>
  `
})
export class ProgrammaticComponent {
  @ViewChildren('container', { read: ViewContainerRef })
  containers!: QueryList<ViewContainerRef>;

  ngAfterViewInit() {
    this.containers.forEach((container, index) => {
      container.createComponent(this.items[index].component);
    });
  }
}
```

### From the Existing Codebase

The project uses a **template-driven approach with `@switch`** to render different panel content:

```typescript
// automobile-discover.component.ts (lines 90-184)
@for (panelId of panelOrder; track panelId) {
  <div class="panel-container" cdkDrag [cdkDragData]="panelId">
    @switch (panelId) {
      @case ('query-control') {
        <app-collapsible-panel-wrapper ...>
          <app-query-control ... />
        </app-collapsible-panel-wrapper>
      }
      @case ('statistics') {
        <app-collapsible-panel-wrapper ...>
          <app-statistics-panel-2 ... />
        </app-collapsible-panel-wrapper>
      }
      // ... more cases
    }
  </div>
}
```

This approach:
- Wraps each panel in a `cdkDrag` container
- Uses `@switch` to select the appropriate component
- Keeps all drag functionality in the parent component

---

## 4. cdkDragHandle Directive

### Purpose

`cdkDragHandle` restricts drag initiation to a specific element within a draggable item. Users can only start dragging by clicking the handle, not anywhere on the item.

### Directive Definition

```typescript
@Directive({
  selector: '[cdkDragHandle]',
  host: {
    'class': 'cdk-drag-handle'
  }
})
export class CdkDragHandle { ... }
```

### Basic Usage

```html
<div cdkDrag>
  <div cdkDragHandle class="handle">
    <i class="pi pi-bars"></i>
  </div>
  <div class="content">
    This content is not draggable directly
  </div>
</div>
```

### Import Requirement

```typescript
import { CdkDrag, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';

@Component({
  imports: [CdkDropList, CdkDrag, CdkDragHandle],
  // ...
})
```

Or use the full module:

```typescript
import { DragDropModule } from '@angular/cdk/drag-drop';
```

### Key Constraints

1. **Must be inside cdkDrag**: The handle must be a descendant of the `cdkDrag` element
2. **Multiple handles allowed**: You can have multiple handles per draggable item
3. **Can be disabled**: Use `cdkDragHandleDisabled` input

### Disabling Handles

```html
<div cdkDrag>
  <div cdkDragHandle [cdkDragHandleDisabled]="isLocked">
    Handle (disabled when locked)
  </div>
</div>
```

### From the Existing Codebase

The `CollapsiblePanelWrapperComponent` demonstrates proper handle usage:

```typescript
// collapsible-panel-wrapper.component.ts (lines 35-38)
<div class="drag-handle" cdkDragHandle pTooltip="Drag to reorder" tooltipPosition="right">
  <i class="pi pi-bars"></i>
</div>
```

This component is designed to be placed INSIDE a `cdkDrag` container:

```html
<!-- Parent component -->
<div cdkDrag>
  <app-collapsible-panel-wrapper>
    <!-- The cdkDragHandle is inside this component -->
  </app-collapsible-panel-wrapper>
</div>
```

### Styling Best Practices

```css
.drag-handle {
  cursor: grab;
  padding: 0.25rem;
  opacity: 0.5;
  transition: opacity 0.2s;

  &:hover {
    opacity: 1;
  }

  &:active {
    cursor: grabbing;
  }
}
```

---

## 5. Best Practices for CDK Drag-Drop with @for Loops (Angular 17)

### Use `track` for Identity

Angular 17's `@for` requires a `track` expression. For drag-drop, this is crucial:

```html
<!-- CORRECT: Track by unique identifier -->
@for (panel of panels; track panel.id) {
  <div cdkDrag>{{ panel.title }}</div>
}

<!-- CORRECT: Track by the value itself if primitives -->
@for (panelId of panelOrder; track panelId) {
  <div cdkDrag>{{ panelId }}</div>
}

<!-- AVOID: Track by index (can cause issues during reorder) -->
@for (panel of panels; track $index) {
  <div cdkDrag>{{ panel.title }}</div>
}
```

### Why Track by ID, Not Index

When you drag and drop:
1. The data array is reordered via `moveItemInArray`
2. Angular re-renders based on the track expression
3. If tracking by `$index`, Angular may recreate DOM elements unnecessarily
4. If tracking by `id`, Angular recognizes existing elements and moves them efficiently

### Complete Pattern for Vertical Panel Stack

```typescript
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray
} from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-panel-stack',
  standalone: true,
  imports: [CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <div
      class="panel-stack"
      cdkDropList
      [cdkDropListData]="panelOrder"
      (cdkDropListDropped)="onDrop($event)">

      @for (panelId of panelOrder; track panelId) {
        <div class="panel-wrapper" cdkDrag [cdkDragData]="panelId">
          <div class="panel-header">
            <div class="drag-handle" cdkDragHandle>
              <i class="pi pi-bars"></i>
            </div>
            <span>{{ getPanelTitle(panelId) }}</span>
          </div>
          <div class="panel-content">
            <!-- Panel content here -->
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .panel-stack {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    /* CDK provides these classes automatically */
    .cdk-drag-preview {
      box-shadow: 0 5px 15px rgba(0,0,0,0.3);
    }

    .cdk-drag-placeholder {
      opacity: 0.3;
      border: 2px dashed #666;
    }

    .cdk-drag-animating {
      transition: transform 250ms ease;
    }

    /* Smooth reordering animation */
    .panel-stack.cdk-drop-list-dragging .panel-wrapper:not(.cdk-drag-placeholder) {
      transition: transform 250ms ease;
    }
  `]
})
export class PanelStackComponent {
  panelOrder = ['panel-1', 'panel-2', 'panel-3'];

  onDrop(event: CdkDragDrop<string[]>): void {
    if (event.previousIndex !== event.currentIndex) {
      moveItemInArray(this.panelOrder, event.previousIndex, event.currentIndex);
      // Optionally persist to storage
      this.saveOrder();
    }
  }
}
```

### Essential CSS Classes (Applied Automatically by CDK)

| Class | When Applied | Purpose |
|-------|--------------|---------|
| `cdk-drag` | Always on cdkDrag elements | Base styling hook |
| `cdk-drag-preview` | On the dragged preview element | Style the "ghost" being dragged |
| `cdk-drag-placeholder` | On the placeholder in the list | Style the empty space |
| `cdk-drag-animating` | During drop animation | Enable smooth transitions |
| `cdk-drop-list-dragging` | On the list when dragging | Style the container during drag |

### From the Existing Codebase - Comprehensive Styling

```css
/* automobile-discover.component.ts (lines 237-262) */
.cdk-drag-preview {
  box-sizing: border-box;
  border-radius: 4px;
  box-shadow: 0 5px 5px -3px rgba(0, 0, 0, 0.2),
              0 8px 10px 1px rgba(0, 0, 0, 0.14),
              0 3px 14px 2px rgba(0, 0, 0, 0.12);
  background: #252526;
  opacity: 0.9;
}

.cdk-drag-placeholder {
  opacity: 0.3;
  background: #3c3c3c;
  border: 2px dashed #666;
  border-radius: 4px;
  min-height: 50px;
}

.cdk-drag-animating {
  transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
}

.panel-stack.cdk-drop-list-dragging .panel-container:not(.cdk-drag-placeholder) {
  transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
}
```

---

## 6. Common Mistakes and How to Avoid Them

### Mistake 1: Not Importing Directives

```typescript
// WRONG - cdkDrag won't work
@Component({
  imports: [], // Missing CdkDrag!
  template: `<div cdkDrag>Drag me</div>`
})

// CORRECT
@Component({
  imports: [CdkDrag],
  template: `<div cdkDrag>Drag me</div>`
})
```

### Mistake 2: Not Updating Data Model

```typescript
// WRONG - Visual reorder but data unchanged
onDrop(event: CdkDragDrop<any[]>): void {
  console.log('Dropped!'); // Does nothing to data
}

// CORRECT
onDrop(event: CdkDragDrop<any[]>): void {
  moveItemInArray(this.items, event.previousIndex, event.currentIndex);
}
```

### Mistake 3: Drag Handle Outside cdkDrag

```html
<!-- WRONG - Handle is sibling, not descendant -->
<div cdkDragHandle>Handle</div>
<div cdkDrag>Content</div>

<!-- CORRECT - Handle inside cdkDrag -->
<div cdkDrag>
  <div cdkDragHandle>Handle</div>
  <div>Content</div>
</div>
```

### Mistake 4: CSS Conflicts

```css
/* PROBLEMATIC - Prevents drag events */
.draggable-item {
  pointer-events: none; /* BAD */
  user-select: none;    /* Can interfere with drag */
  position: fixed;      /* Causes issues */
}

/* SAFE for drag-drop */
.draggable-item {
  /* These are fine */
  cursor: grab;
  touch-action: none; /* OK for touch devices */
}
```

### Mistake 5: Scrollable Container Issues

```html
<!-- WRONG - Auto-scroll won't work -->
<div style="overflow: auto; height: 300px;">
  <div cdkDropList>
    <div cdkDrag>Item</div>
  </div>
</div>

<!-- CORRECT - Add cdkScrollable -->
<div cdkScrollable style="overflow: auto; height: 300px;">
  <div cdkDropList>
    <div cdkDrag>Item</div>
  </div>
</div>
```

### Mistake 6: Track by Index in @for

```html
<!-- PROBLEMATIC - Can cause DOM recreation issues -->
@for (item of items; track $index) {
  <div cdkDrag>{{ item.name }}</div>
}

<!-- BETTER - Track by unique ID -->
@for (item of items; track item.id) {
  <div cdkDrag>{{ item.name }}</div>
}
```

---

## 7. Orientation Options

### Vertical (Default)

```html
<div cdkDropList>
  <!-- Items stack vertically -->
</div>
```

### Horizontal

```html
<div cdkDropList cdkDropListOrientation="horizontal">
  <!-- Items arranged horizontally -->
</div>
```

### Mixed (Angular CDK 18.1.0+)

For wrapping grids:

```html
<div cdkDropList cdkDropListOrientation="mixed">
  <!-- Items can wrap to next line -->
</div>
```

**Note:** Mixed orientation uses DOM manipulation rather than transforms, so it cannot animate the sorting action.

### Axis Locking

Constrain movement to one axis:

```html
<div cdkDrag cdkDragLockAxis="y">
  <!-- Can only move vertically -->
</div>

<div cdkDrag cdkDragLockAxis="x">
  <!-- Can only move horizontally -->
</div>
```

---

## 8. Summary: Correct Pattern for Vertical Panel Stack

### Complete Implementation Checklist

1. **Import directives** in standalone component:
   ```typescript
   imports: [CdkDropList, CdkDrag, CdkDragHandle]
   ```

2. **Add cdkDropList** to container:
   ```html
   <div cdkDropList (cdkDropListDropped)="onDrop($event)">
   ```

3. **Add cdkDrag** to each item:
   ```html
   @for (item of items; track item.id) {
     <div cdkDrag>
   ```

4. **Add cdkDragHandle** (optional) for restricted drag initiation:
   ```html
   <div cdkDragHandle class="handle">...</div>
   ```

5. **Update data model** in drop handler:
   ```typescript
   moveItemInArray(this.items, event.previousIndex, event.currentIndex);
   ```

6. **Add CSS** for visual feedback:
   ```css
   .cdk-drag-preview { /* ghost styling */ }
   .cdk-drag-placeholder { /* empty space styling */ }
   .cdk-drag-animating { transition: transform 250ms; }
   ```

---

## Sources

- [Angular Drag and Drop Guide](https://angular.dev/guide/drag-drop) - Official Angular documentation
- [CdkDrag API Reference](https://angular.dev/api/cdk/drag-drop/CdkDrag) - Directive details
- [CdkDragHandle API Reference](https://angular.dev/api/cdk/drag-drop/CdkDragHandle) - Handle directive
- [Angular Material CDK Drag and Drop Overview](https://material.angular.dev/cdk/drag-drop/overview) - Material documentation
- [CdkDrag Source Code](https://github.com/angular/components/blob/main/src/cdk/drag-drop/directives/drag.ts) - Implementation reference
- [CdkDragHandle Source Code](https://github.com/angular/components/blob/main/src/cdk/drag-drop/directives/drag-handle.ts) - Handle implementation
- [Tim Deschryver's CDK Drag-Drop Guide](https://timdeschryver.dev/blog/exploring-drag-and-drop-with-the-new-angular-material-cdk) - Community tutorial
- [Angular CDK Multi Direction Movement](https://dev.to/ngmaterialdev/angular-cdk-drag-drop-multi-direction-movement-54l5) - Mixed orientation patterns
