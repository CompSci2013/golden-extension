# Panel Registry Architecture Research

**Project:** Golden Extension - Angular Panel System
**Researched:** 2026-02-06
**Context:** Evaluating panel registry pattern for reorderable, declarative panels

## Executive Summary

The current implementation has an interesting split-brain situation: there is a `PanelRegistryService` and declarative `AUTOMOBILE_PANEL_DEFINITIONS`, but the actual rendering uses a hardcoded `@switch` statement in the template. This means **the registry exists but is not being used for rendering** - it only provides panel order defaults.

**Verdict:** The registry pattern as currently implemented is premature abstraction. The template-driven `@switch` approach is simpler and appropriate for the current scale (6 panels). However, the registry's declarative definitions ARE valuable for a different reason - they document panel metadata and provide type safety.

## Current Architecture Analysis

### What Exists

1. **PanelRegistryService** (`panel-registry.service.ts`)
   - Simple Map-based registry by domain
   - Methods: `register()`, `getPanels()`, `getPanel()`, `getDefaultPanelOrder()`
   - Provides `PanelDefinition` interface with inputs/outputs functions

2. **Panel Definitions** (`automobile-panel-definitions.ts`)
   - Array of `PanelDefinition` objects
   - Each defines: id, title, component, inputs function, outputs function
   - Includes display options: showPopOut, defaultCollapsed, defaultHeight

3. **AutomobileDiscoverComponent**
   - Uses CDK drag-drop for reordering
   - Renders panels via `@switch` on panelId
   - **Does NOT use ngComponentOutlet** - each panel case is explicit
   - Persists order via UserPreferencesService

4. **CollapsiblePanelWrapperComponent**
   - Uses `<ng-content>` projection (not dynamic component)
   - Handles collapse/expand, drag handle, pop-out

### The Contradiction

The registry defines panels declaratively:
```typescript
{
  id: 'query-control',
  component: QueryControlComponent,
  inputs: (ctx) => ({ domainConfig: ctx.domainConfig }),
  outputs: (ctx) => ({ urlParamsChange: (p) => ctx.onUrlParamsChange(p) })
}
```

But the template ignores this and hardcodes:
```html
@case ('query-control') {
  <app-collapsible-panel-wrapper ...>
    <app-query-control
      [domainConfig]="domainConfig"
      (urlParamsChange)="onUrlParamsChange($event)">
    </app-query-control>
  </app-collapsible-panel-wrapper>
}
```

**The registry provides no rendering benefit.** It only provides `getDefaultPanelOrder()`.

## Research Question 1: Is a Registry Needed?

### Analysis

| Criterion | Registry Approach | Direct Template |
|-----------|-------------------|-----------------|
| Adding a panel | Definition + Template case | Template case only |
| Type safety | `PanelDefinition` interface | Component type checking |
| IDE support | Weak (dynamic) | Strong (explicit) |
| Debuggability | Harder (indirection) | Direct |
| Reusability | Possible cross-domain | Per-domain templates |
| Code loc/panel | ~15 lines definition + ~15 lines template | ~15 lines template |

### Conclusion

**For 6 panels: No registry needed.** The registry adds complexity without benefit at this scale.

**When a registry becomes valuable:**
- 15+ panels per page
- Panels shared across 3+ domains with identical behavior
- Runtime panel addition/removal needed
- Plugin architecture where panels come from external modules

### Recommendation

Keep the `PanelDefinition` interface for **documentation and type safety**, but remove the service-based registry pattern. Use a simple exported constant array per domain.

## Research Question 2: Simplest Reorderable Panels

### Option A: Current Approach (@switch + CDK)

```html
<div cdkDropList (cdkDropListDropped)="onDrop($event)">
  @for (panelId of panelOrder; track panelId) {
    <div cdkDrag>
      @switch (panelId) {
        @case ('panel-a') { <panel-a-component /> }
        @case ('panel-b') { <panel-b-component /> }
      }
    </div>
  }
</div>
```

**Pros:**
- Explicit, readable, type-safe
- Full IDE support (go-to-definition, refactoring)
- Easy to debug
- Each panel's inputs/outputs visible in template

**Cons:**
- Must update template when adding panels
- Repetitive wrapper boilerplate

**Verdict:** Best for < 15 panels.

### Option B: ngComponentOutlet (Dynamic)

```html
<div cdkDropList (cdkDropListDropped)="onDrop($event)">
  @for (panel of panels; track panel.id) {
    <div cdkDrag>
      <ng-container
        *ngComponentOutlet="panel.component; inputs: panel.inputs">
      </ng-container>
    </div>
  }
</div>
```

**Pros:**
- Adding panel requires only definition change
- Cleaner template (no switch)
- Better for plugin architectures

**Cons:**
- No `ngComponentOutletOutputs` in Angular - outputs require workarounds
- Weaker type safety (inputs are `Record<string, any>`)
- IDE support limited (can't navigate to component)
- Debugging harder (must trace through outlet)
- Must manually access `componentInstance` for outputs

**Output Handling Workaround:**
```typescript
// Must subscribe to outputs via componentInstance
@ViewChildren(NgComponentOutlet) outlets: QueryList<NgComponentOutlet>;

ngAfterViewInit() {
  this.outlets.changes.subscribe(() => {
    this.outlets.forEach((outlet, i) => {
      const instance = outlet.componentInstance;
      if (instance.someOutput) {
        instance.someOutput.subscribe(event => this.handleEvent(i, event));
      }
    });
  });
}
```

**Verdict:** Over-engineering for this use case. The output handling alone adds significant complexity.

### Option C: ViewContainerRef (Programmatic)

```typescript
@ViewChild('container', { read: ViewContainerRef }) container: ViewContainerRef;

renderPanels() {
  this.container.clear();
  for (const panel of this.panels) {
    const ref = this.container.createComponent(panel.component);
    Object.assign(ref.instance, panel.inputs);
    panel.outputs.forEach((name, handler) => {
      ref.instance[name].subscribe(handler);
    });
  }
}
```

**Pros:**
- Full control over component lifecycle
- Can handle outputs properly

**Cons:**
- Manual DOM management
- Must handle change detection manually
- CDK drag-drop integration complex
- Most boilerplate of all options

**Verdict:** Only for advanced scenarios (lazy loading, plugin systems).

### Recommendation: Stick with @switch

The current `@switch` approach is appropriate. The "boilerplate" of explicit panel cases is actually valuable - it's documentation and type safety.

**To reduce boilerplate**, create a helper for the wrapper:

```html
@case ('query-control') {
  <app-panel panelId="query-control" title="Query Control">
    <app-query-control ... />
  </app-panel>
}
```

This is clearer than:
```html
<ng-container *ngComponentOutlet="getComponent('query-control')" />
```

## Research Question 3: Dynamic vs Template-Driven Trade-offs

### Detailed Comparison

| Aspect | Template-Driven (@switch) | Dynamic (ngComponentOutlet) |
|--------|---------------------------|----------------------------|
| **Type Safety** | Full | Partial (inputs loose) |
| **IDE Support** | Excellent | Limited |
| **Refactoring** | Safe | Manual verification |
| **Debugging** | Direct | Indirect |
| **Test Isolation** | Easy | Requires setup |
| **Bundle Size** | All panels in module | Can lazy-load |
| **Adding Panels** | Template + imports | Definition only |
| **Output Binding** | Native | Manual subscription |
| **Change Detection** | Automatic | Automatic |
| **Performance** | Equal | Equal |

### When to Use Each

**Use Template-Driven (@switch) when:**
- Panel count is manageable (< 15)
- Type safety is important
- Team wants IDE navigation
- No plugin/extension system needed
- Outputs are used heavily

**Use Dynamic (ngComponentOutlet) when:**
- Panel count is large (15+)
- Panels come from external sources
- Runtime configuration needed
- Building a plugin system
- Minimal output binding

### Hybrid Approach

For growing applications, consider:

1. **Keep definitions for metadata** (not rendering)
2. **Keep @switch for rendering** (type safety)
3. **Extract common wrapper logic** (reduce repetition)

```typescript
// panel-metadata.ts - for documentation and tooling
export const PANEL_METADATA = {
  'query-control': {
    title: 'Query Control',
    defaultCollapsed: false,
    defaultHeight: '80px'
  },
  // ...
} as const;

// template - still explicit but uses metadata
@case ('query-control') {
  <app-panel [config]="PANEL_METADATA['query-control']">
    <app-query-control ... />
  </app-panel>
}
```

## Recommended Architecture

### Immediate (Current Scale)

1. **Remove PanelRegistryService** - it's unused for rendering
2. **Keep panel definitions as metadata** - useful for documentation
3. **Keep @switch template approach** - appropriate for 6 panels
4. **Simplify wrapper** - reduce per-panel boilerplate

### Future (If Scale Increases)

If panel count grows to 15+ or cross-domain reuse emerges:

1. **Evaluate ngComponentOutlet** - but only if output complexity is low
2. **Consider lazy loading** - via @defer blocks, not dynamic components
3. **Keep hybrid** - critical panels as explicit, optional panels as dynamic

## Panel Order Persistence Analysis

The current `UserPreferencesService` is well-designed:

**Good patterns:**
- Domain-aware key namespacing
- BehaviorSubject for reactive updates
- Graceful fallback (API -> localStorage)
- Merge logic for new panels

**One concern:**
- Default panel order is hardcoded in service, separate from domain definitions

**Recommendation:**
- Move default order to domain definition files
- Service should only handle persistence, not defaults

```typescript
// automobile-panel-definitions.ts
export const AUTOMOBILE_DEFAULT_PANEL_ORDER = [
  'query-control',
  'statistics',
  'chart-body-class',
  // ...
];

// component
const defaults = AUTOMOBILE_DEFAULT_PANEL_ORDER;
const saved = await this.prefs.getPanelOrder();
this.panelOrder = this.mergePanelOrder(saved, defaults);
```

## Comparison with Other Domains

**Agriculture domain** uses a completely different approach:
- No registry
- No CDK drag-drop
- Hardcoded panel order in component
- Different template structure

This inconsistency suggests the registry pattern was experimental in the automobile domain and not adopted elsewhere.

**Recommendation:** Either commit to the pattern for all domains or remove it. Currently it's orphaned.

## Summary of Recommendations

| Aspect | Current | Recommended |
|--------|---------|-------------|
| Registry service | Exists, unused | Remove |
| Panel definitions | Per-domain | Keep for metadata |
| Template rendering | @switch | Keep (appropriate) |
| Order persistence | UserPreferencesService | Keep |
| Default order source | Service | Move to domain defs |
| Wrapper component | CollapsiblePanelWrapper | Simplify further |
| Cross-domain consistency | Inconsistent | Standardize on @switch |

## Sources

- [Angular ngComponentOutlet API](https://angular.dev/api/common/NgComponentOutlet) - Official Angular documentation
- [Angular CDK Drag-Drop](https://material.angular.dev/cdk/drag-drop/overview) - Official Material CDK docs
- [Dynamic Components in Angular](https://dev.to/railsstudent/render-dynamic-components-the-simple-way-in-angular-ngcomponentoutlet-2jil) - Community patterns
- [ngSwitch vs ngTemplateOutlet](https://articles.angularnation.net/too-many-ngswitch-meet-ngtemplateoutlet/) - Complexity comparison

## Confidence Assessment

| Finding | Confidence | Basis |
|---------|------------|-------|
| @switch is appropriate for 6 panels | HIGH | Angular docs, community consensus |
| ngComponentOutlet lacks output binding | HIGH | Official Angular docs (v21.1) |
| Registry is premature abstraction | HIGH | Code analysis shows unused |
| CDK drag-drop is correct choice | HIGH | Official Angular recommendation |
| UserPreferencesService is well-designed | HIGH | Code review |
