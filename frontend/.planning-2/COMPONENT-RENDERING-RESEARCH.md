# Component Rendering Strategies for Panel System

**Domain:** Angular 17 dynamic component rendering with CDK drag-drop
**Researched:** 2026-02-06
**Overall Confidence:** HIGH (verified via Angular official docs)

---

## Executive Summary

This research compares four approaches for rendering dynamic panel components in an Angular 17 application with CDK drag-drop support. The existing codebase uses `@switch` with explicit template cases, which works but becomes verbose as panels grow.

**Recommendation:** Use **ngComponentOutlet** for the panel system. It provides the best balance of:
- Clean template syntax (eliminates verbosity)
- Full CDK drag-drop compatibility (components render in normal DOM flow)
- Angular 17+ input binding support (declarative, no manual wiring)
- OnPush change detection compatibility

---

## Approach Comparison

### 1. Template-Driven with @switch (Current Approach)

**What it does:** Explicit `@switch` block with a `@case` for each panel type, manually wiring each component's inputs/outputs.

**Example (from existing code):**
```html
@for (panelId of panelOrder; track panelId) {
  <div class="panel-container" cdkDrag [cdkDragData]="panelId">
    @switch (panelId) {
      @case ('manufacturer-model-picker') {
        <app-collapsible-panel-wrapper panelId="manufacturer-model-picker" ...>
          <app-base-picker [configId]="pickerConfigId" (selectionChange)="...">
          </app-base-picker>
        </app-collapsible-panel-wrapper>
      }
      @case ('query-control') { ... }
      @case ('statistics') { ... }
      @case ('chart-body-class') { ... }
      @case ('chart-year') { ... }
      @case ('results-table') { ... }
    }
  </div>
}
```

| Aspect | Assessment |
|--------|------------|
| **Pros** | Type-safe, explicit, easy to understand, full IDE support, works perfectly with CDK drag-drop |
| **Cons** | Verbose (each panel = 10-20 lines), adding panels requires template changes, no reusability across pages |
| **CDK Compatibility** | Excellent - components exist in normal DOM flow |
| **Change Detection** | Excellent - standard Angular behavior |
| **When to Use** | Small number of panels (< 5), panels with very different input/output signatures |

**Verdict:** Works well for small, stable panel sets. Becomes maintenance burden at scale.

---

### 2. ngComponentOutlet (Recommended)

**What it does:** Declarative directive that dynamically instantiates a component type and inserts it into the DOM.

**Angular 17+ Features:**
- `ngComponentOutletInputs` - bind inputs as object literal
- `ngComponentOutletInjector` - custom DI context
- `ngComponentOutletContent` - content projection

**Example Implementation:**
```typescript
// Panel definition with component type and inputs
interface PanelConfig {
  id: string;
  title: string;
  component: Type<any>;
  inputs: Record<string, any>;
  defaultCollapsed?: boolean;
}

// In component class
panelConfigs: PanelConfig[] = [
  {
    id: 'manufacturer-model-picker',
    title: 'Manufacturer-Model Picker',
    component: BasePickerComponent,
    inputs: { configId: 'automobile-discover-manufacturer-model-picker' },
    defaultCollapsed: true
  },
  {
    id: 'statistics',
    title: 'Statistics',
    component: StatisticsPanel2Component,
    inputs: { domainConfig: this.domainConfig, chartIds: ['manufacturer', 'top-models'] },
    defaultCollapsed: false
  }
  // ... more panels
];
```

```html
@for (panel of orderedPanels; track panel.id) {
  <div class="panel-container" cdkDrag [cdkDragData]="panel.id">
    <app-collapsible-panel-wrapper
      [panelId]="panel.id"
      [title]="panel.title"
      [defaultCollapsed]="panel.defaultCollapsed ?? false">

      <ng-container
        *ngComponentOutlet="panel.component; inputs: panel.inputs">
      </ng-container>

    </app-collapsible-panel-wrapper>
  </div>
}
```

| Aspect | Assessment |
|--------|------------|
| **Pros** | Clean template, data-driven, adding panels = adding config objects, reusable across pages |
| **Cons** | Slightly less type-safe (inputs are Record<string, any>), outputs require injector pattern |
| **CDK Compatibility** | Excellent - ng-container doesn't affect DOM structure |
| **Change Detection** | Excellent - uses setInput() internally, works with OnPush |
| **When to Use** | Moderate to large panel counts, data-driven UIs, config-based rendering |

**Handling Outputs:**
```typescript
// Create injector with callback services
getInjector(panel: PanelConfig): Injector {
  return Injector.create({
    parent: this.injector,
    providers: [
      { provide: PANEL_CALLBACKS, useValue: {
        onSelectionChange: (event: any) => this.handleSelection(panel.id, event),
        onUrlParamsChange: (params: Params) => this.urlStateService.setParams(params)
      }}
    ]
  });
}
```

**Verdict:** Best balance for panel systems. Scales well, maintains CDK compatibility.

---

### 3. createComponent() (Standalone API)

**What it does:** Creates a component programmatically without inserting it into the view hierarchy. You must manually attach the host element.

**Example:**
```typescript
import { createComponent, EnvironmentInjector } from '@angular/core';

const componentRef = createComponent(StatisticsPanel2Component, {
  environmentInjector: this.envInjector,
  elementInjector: this.injector
});

// Must manually attach to DOM
this.renderer.appendChild(this.container.nativeElement, componentRef.location.nativeElement);

// Set inputs
componentRef.setInput('domainConfig', this.domainConfig);
componentRef.setInput('chartIds', ['manufacturer', 'top-models']);
```

| Aspect | Assessment |
|--------|------------|
| **Pros** | Maximum control, works for overlays/portals, component exists outside view hierarchy |
| **Cons** | Manual DOM attachment, manual lifecycle management, easy to leak memory |
| **CDK Compatibility** | Poor for lists - manual DOM insertion breaks CDK position tracking |
| **Change Detection** | Manual - must call detectChanges() or attach to ApplicationRef |
| **When to Use** | Overlays, portals, floating elements, NOT for list-based panels |

**Verdict:** Wrong tool for panel lists. Use for modals, tooltips, or overlays instead.

---

### 4. ViewContainerRef.createComponent()

**What it does:** Creates a component and inserts it as a sibling to the container element. Angular manages lifecycle.

**Example:**
```typescript
@ViewChild('panelContainer', { read: ViewContainerRef })
container!: ViewContainerRef;

renderPanel(config: PanelConfig): void {
  const componentRef = this.container.createComponent(config.component);
  componentRef.setInput('domainConfig', this.domainConfig);

  // Store reference for cleanup
  this.componentRefs.push(componentRef);
}

ngOnDestroy(): void {
  this.componentRefs.forEach(ref => ref.destroy());
}
```

| Aspect | Assessment |
|--------|------------|
| **Pros** | Full control, automatic view attachment, can add/remove/reorder programmatically |
| **Cons** | Imperative (not declarative), manual cleanup required, more boilerplate |
| **CDK Compatibility** | Moderate - requires careful management with reordering |
| **Change Detection** | Good - integrated with view hierarchy |
| **When to Use** | Complex dynamic scenarios, conditional rendering, runtime add/remove |

**CDK Drag-Drop Challenge:**
When using ViewContainerRef with CDK drag-drop, you must synchronize your data model with DOM position manually:

```typescript
onDrop(event: CdkDragDrop<PanelConfig[]>): void {
  // Update data model
  moveItemInArray(this.panels, event.previousIndex, event.currentIndex);

  // ViewContainerRef doesn't auto-reorder - must clear and recreate
  // OR use move() method
  this.container.move(
    this.container.get(event.previousIndex)!,
    event.currentIndex
  );
}
```

**Verdict:** More powerful than needed for static panel definitions. Use when panels are truly dynamic (user creates/deletes at runtime).

---

## Recommendation Matrix

| Scenario | Recommended Approach |
|----------|---------------------|
| **Fixed panel set, different signatures** | @switch |
| **Config-driven panels, uniform interface** | ngComponentOutlet |
| **Runtime panel creation/deletion** | ViewContainerRef |
| **Modals, overlays, portals** | createComponent() |

---

## CDK Drag-Drop Integration

### Key Considerations

1. **Data Model is Source of Truth**
   CDK drag-drop does NOT update your data model. Always update the array and let Angular re-render:
   ```typescript
   onPanelDrop(event: CdkDragDrop<string[]>): void {
     moveItemInArray(this.panelOrder, event.previousIndex, event.currentIndex);
     // Angular's @for with track handles DOM reconciliation
   }
   ```

2. **Track Expression is Critical**
   With `@for`, always use a stable identifier (not `$index` for reorderable lists):
   ```html
   @for (panel of orderedPanels; track panel.id) { ... }
   ```
   This ensures Angular reuses DOM nodes during reorder instead of recreating them.

3. **ngComponentOutlet + CDK Works Well**
   The `ng-container` with `*ngComponentOutlet` doesn't add DOM nodes, so CDK sees the actual panel wrapper. The pattern:
   ```html
   <div cdkDrag>
     <ng-container *ngComponentOutlet="..."></ng-container>
   </div>
   ```
   Works correctly because `cdkDrag` is on a real DOM element.

4. **Avoid Nested Drop Lists**
   If panels contain their own drag-drop zones, use `cdkDropListGroup` and handle events carefully to prevent conflicts.

---

## Change Detection with Dynamic Components

### OnPush Compatibility

All four approaches work with `OnPush`, but with different patterns:

| Approach | OnPush Pattern |
|----------|---------------|
| @switch | Native - inputs bound normally |
| ngComponentOutlet | Uses setInput() internally - triggers correctly |
| createComponent() | Must call detectChanges() manually |
| ViewContainerRef | Uses setInput() - triggers correctly |

### Best Practice

For panels in an OnPush parent:
```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DiscoverComponent {
  // Use immutable panel configs
  panelConfigs = signal<PanelConfig[]>([...]);

  // Compute ordered panels reactively
  orderedPanels = computed(() => {
    const order = this.panelOrder();
    return order.map(id => this.panelConfigs().find(p => p.id === id)!);
  });
}
```

---

## Handling Outputs with ngComponentOutlet

The main limitation of ngComponentOutlet is output handling. Three patterns:

### Pattern 1: Service Injection (Recommended)

```typescript
// Define a token for panel callbacks
const PANEL_CALLBACKS = new InjectionToken<PanelCallbacks>('PANEL_CALLBACKS');

interface PanelCallbacks {
  onSelectionChange?: (event: any) => void;
  onUrlParamsChange?: (params: Params) => void;
}

// In parent component
getInjector(panelId: string): Injector {
  return Injector.create({
    parent: this.injector,
    providers: [{
      provide: PANEL_CALLBACKS,
      useValue: {
        onSelectionChange: (e: any) => this.handleSelection(panelId, e),
        onUrlParamsChange: (p: Params) => this.handleUrlParams(p)
      }
    }]
  });
}

// In dynamic component
export class BasePickerComponent {
  private callbacks = inject(PANEL_CALLBACKS, { optional: true });

  onSelect(event: any): void {
    this.callbacks?.onSelectionChange?.(event);
  }
}
```

### Pattern 2: Event Bus / Shared Service

```typescript
@Injectable({ providedIn: 'root' })
export class PanelEventService {
  private events$ = new Subject<PanelEvent>();

  emit(event: PanelEvent): void {
    this.events$.next(event);
  }

  on(panelId: string): Observable<PanelEvent> {
    return this.events$.pipe(filter(e => e.panelId === panelId));
  }
}
```

### Pattern 3: componentInstance Access (Limited)

```html
<ng-container
  *ngComponentOutlet="panel.component; inputs: panel.inputs"
  #outlet="ngComponentOutlet">
</ng-container>
```

Then access `outlet.componentInstance` - but this is imperative and fights against Angular's declarative model.

---

## Migration Path from @switch to ngComponentOutlet

### Step 1: Define Panel Configs

```typescript
// panel-definitions.ts
export interface PanelDefinition {
  id: string;
  title: string;
  component: Type<any>;
  defaultCollapsed?: boolean;
  showPopOut?: boolean;
}

export const AUTOMOBILE_PANELS: PanelDefinition[] = [
  { id: 'manufacturer-model-picker', title: 'Manufacturer-Model Picker',
    component: BasePickerComponent, defaultCollapsed: true },
  { id: 'query-control', title: 'Query Control',
    component: QueryControlComponent, defaultCollapsed: true },
  { id: 'statistics', title: 'Statistics',
    component: StatisticsPanel2Component, defaultCollapsed: false },
  // ...
];
```

### Step 2: Create Input Resolver

```typescript
// Build inputs dynamically per panel
getPanelInputs(panelId: string): Record<string, any> {
  switch (panelId) {
    case 'manufacturer-model-picker':
      return { configId: this.pickerConfigId };
    case 'statistics':
      return {
        domainConfig: this.domainConfig,
        chartIds: ['manufacturer', 'top-models']
      };
    case 'results-table':
      return { domainConfig: this.domainConfig };
    default:
      return {};
  }
}
```

### Step 3: Refactor Template

```html
@for (panelId of panelOrder; track panelId) {
  @let panel = getPanelDefinition(panelId);
  <div class="panel-container" cdkDrag [cdkDragData]="panelId">
    <app-collapsible-panel-wrapper
      [panelId]="panel.id"
      [title]="panel.title"
      [showPopOut]="panel.showPopOut ?? true"
      [defaultCollapsed]="panel.defaultCollapsed ?? false"
      [isPoppedOut]="isPanelPoppedOut(panel.id)"
      (popOutClick)="popOutPanel($event, panel.id)">

      <ng-container
        *ngComponentOutlet="panel.component;
                            inputs: getPanelInputs(panel.id);
                            injector: getPanelInjector(panel.id)">
      </ng-container>

    </app-collapsible-panel-wrapper>
  </div>
}
```

### Step 4: Handle Outputs via Injector

Components that emit outputs should check for injected callbacks:

```typescript
// In BasePickerComponent
private callbacks = inject(PANEL_CALLBACKS, { optional: true });

onSelectionChange(event: SelectionEvent): void {
  // Still emit for non-dynamic usage
  this.selectionChange.emit(event);

  // Also call injected callback for dynamic usage
  this.callbacks?.onSelectionChange?.(event);
}
```

---

## Performance Considerations

### Bundle Size

| Approach | Impact |
|----------|--------|
| @switch | All components in main bundle (unless lazy) |
| ngComponentOutlet | Same as @switch |
| createComponent | Can lazy-load components |
| ViewContainerRef | Can lazy-load components |

For lazy loading with ngComponentOutlet:
```typescript
async loadHeavyPanel(): Promise<void> {
  const { HeavyChartComponent } = await import('./heavy-chart.component');
  this.panelConfigs.update(configs => [
    ...configs,
    { id: 'heavy-chart', component: HeavyChartComponent, ... }
  ]);
}
```

### Memory

All approaches require proper cleanup. With ngComponentOutlet, Angular handles destruction when the component changes. With ViewContainerRef, you must call `destroy()` on stored ComponentRefs.

### Change Detection Cycles

- `@switch` + `@for track`: Optimal - Angular minimizes DOM operations
- `ngComponentOutlet`: Same as @switch when inputs are stable objects
- `ViewContainerRef`: Requires `markForCheck()` in some scenarios

---

## Sources

### Official Documentation (HIGH Confidence)
- [Angular: NgComponentOutlet API](https://angular.dev/api/common/NgComponentOutlet)
- [Angular: Programmatically rendering components](https://angular.dev/guide/components/programmatic-rendering)
- [Angular: CDK Drag and Drop](https://angular.dev/guide/drag-drop)
- [Angular: @for directive](https://angular.dev/api/core/@for)

### Community Resources (MEDIUM Confidence)
- [DEV.to: Render dynamic components the simple way](https://dev.to/railsstudent/render-dynamic-components-the-simple-way-in-angular-ngcomponentoutlet-2jil)
- [Medium: New input binding for NgComponentOutlet](https://medium.com/ngconf/new-input-binding-for-ngcomponentoutlet-cb18a86a739d)
- [DEV.to: ViewContainerRef Deep Dive](https://dev.to/rohit_singh_ee84e64941db7/mastering-viewcontainerref-in-angular-a-deep-dive-into-dynamic-component-loading-24ca)
- [This Dot Labs: CDK Sorting with Drag & Drop](https://www.thisdot.co/blog/angular-cdk-sorting-items-using-drag-and-drop)

---

## Final Recommendation

**For the automobile-discover panel system, migrate from @switch to ngComponentOutlet:**

1. **Why:** The current 6 panels are approaching the threshold where @switch verbosity hurts maintainability. Adding charts or pickers requires ~15 lines of template per panel.

2. **How:** Follow the migration path above. Create panel definitions, build an input resolver, and wire outputs via injector.

3. **Risk:** Low. ngComponentOutlet is stable, well-documented, and works identically with CDK drag-drop.

4. **When NOT to use ngComponentOutlet:**
   - If panels have wildly different input signatures that don't fit a Record<string, any> pattern
   - If you need complex output handling that doesn't fit the callback injection pattern
   - If you're adding < 3 panels and don't expect growth

The existing CollapsiblePanelWrapperComponent remains unchanged - it already uses content projection (`<ng-content>`) which works perfectly with ngComponentOutlet's output.
