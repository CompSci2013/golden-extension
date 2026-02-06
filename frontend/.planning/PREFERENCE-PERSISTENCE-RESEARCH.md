# Preference Persistence Research: Panel State

**Researched:** 2026-02-06
**Context:** Panel order and collapsed state persistence patterns
**Overall Confidence:** HIGH

---

## Executive Summary

The existing `UserPreferencesService` is well-architected for panel state persistence but has a critical infinite loop pitfall that must be addressed carefully. The service already implements:

1. **Panel order persistence** via `savePanelOrder()` / `getPanelOrder()`
2. **Collapsed state persistence** via `saveCollapsedPanels()` / `getCollapsedPanels()`
3. **New panel handling** via `mergePanelOrder()` - already implemented!

The main gaps are:
- **No synchronous getters** - forces `take(1)` pattern that's error-prone
- **Outdated defaults** - `DEFAULT_PANEL_ORDER` doesn't match actual panels
- **Dead backend code** - adds 5-second timeout delay on every load

---

## Current Service Analysis

### What Already Works

```typescript
// Panel order: Array of panel IDs in display order
savePanelOrder(order: string[]): void
getPanelOrder(): Observable<string[]>

// Collapsed panels: Array of panel IDs that are collapsed
saveCollapsedPanels(panels: string[]): void
getCollapsedPanels(): Observable<string[]>

// Already handles new panels!
private mergePanelOrder(stored: string[], defaults: string[]): string[]
```

### Storage Format (Already Implemented)

```
localStorage['prefs:automobiles:panelOrder'] = ['query-control', 'statistics-panel-2', ...]
localStorage['prefs:automobiles:collapsedPanels'] = ['query-control', 'statistics-panel-2']
```

### Key Strength: New Panel Handling

The service **already solves** the "new panel added after preferences saved" problem:

```typescript
private mergePanelOrder(stored: string[], defaults: string[]): string[] {
  const defaultsSet = new Set(defaults);

  // Filter out panels that no longer exist in defaults
  const result = stored.filter(panelId => defaultsSet.has(panelId));

  // Insert new panels at their relative position from defaults
  for (let i = 0; i < defaults.length; i++) {
    const panelId = defaults[i];
    if (!resultSet.has(panelId)) {
      // Find best insertion position based on neighboring panels
      // ... inserts at relative position
    }
  }
  return result;
}
```

**This means:**
- New panels appear at their "natural" position (not always at end)
- Removed panels are automatically cleaned from stored preferences
- User's customization is preserved for existing panels

---

## Critical Issue: Infinite Loop with BehaviorSubject

### The Problem

BehaviorSubject emits immediately on subscription. If you subscribe to get current state, modify it, and save it back, the save triggers another emission, which triggers your subscription again.

```typescript
// BAD - Creates infinite loop
ngOnInit(): void {
  this.userPreferences.getCollapsedPanels()
    .pipe(takeUntil(this.destroy$))  // Stays subscribed!
    .subscribe(collapsedPanels => {
      // Some logic that might call save...
      this.userPreferences.saveCollapsedPanels(modified);  // Triggers subscription again!
    });
}
```

**Symptom:** "Maximum call stack size exceeded" error

### Current Workaround (Correct but Fragile)

The `CollapsiblePanelWrapperComponent` correctly uses `take(1)`:

```typescript
// GOOD - Current implementation
private saveCollapseState(): void {
  this.userPreferences.getCollapsedPanels()
    .pipe(take(1))  // Completes immediately
    .subscribe(current => {
      const collapsedSet = new Set(current || []);
      this.isCollapsed ? collapsedSet.add(this.panelId) : collapsedSet.delete(this.panelId);
      this.userPreferences.saveCollapsedPanels(Array.from(collapsedSet));
    });
}
```

### Recommended Solution: Add Synchronous Getters

The pattern of subscribing with `take(1)` just to get the current value is:
1. **Verbose** - 5 lines instead of 1
2. **Error-prone** - Easy to forget `take(1)`
3. **Unnecessary** - BehaviorSubject stores the current value

**Add these methods to `UserPreferencesService`:**

```typescript
/**
 * Get current panel order synchronously
 * Use when you need the current value without subscribing to updates
 */
getCurrentPanelOrder(): string[] {
  return this.panelOrderSubject.getValue();
}

/**
 * Get current collapsed panels synchronously
 * Use when you need the current value without subscribing to updates
 */
getCurrentCollapsedPanels(): string[] {
  return this.collapsedPanelsSubject.getValue();
}
```

**Then components can do:**

```typescript
// BEST - With synchronous getters
private saveCollapseState(): void {
  const current = this.userPreferences.getCurrentCollapsedPanels();
  const collapsedSet = new Set(current || []);
  this.isCollapsed ? collapsedSet.add(this.panelId) : collapsedSet.delete(this.panelId);
  this.userPreferences.saveCollapsedPanels(Array.from(collapsedSet));
}
```

---

## Best Practices for Panel State Persistence

### Pattern 1: Separate Read and Write Concerns

```typescript
// READ: Subscribe for reactive updates (UI binding)
ngOnInit(): void {
  this.userPreferences.getPanelOrder()
    .pipe(takeUntil(this.destroy$))
    .subscribe(order => {
      this.panelOrder = order;
    });
}

// WRITE: Use synchronous getter to modify
onDrop(event: CdkDragDrop<string[]>): void {
  const current = this.userPreferences.getCurrentPanelOrder();
  const newOrder = moveItemInArray(current, event.previousIndex, event.currentIndex);
  this.userPreferences.savePanelOrder(newOrder);
}
```

### Pattern 2: Don't Expose Subject Directly

The service correctly exposes observables, not subjects:

```typescript
// GOOD - Current implementation
getPanelOrder(): Observable<string[]> {
  return this.panelOrderSubject.asObservable();  // Read-only observable
}
```

This prevents external code from calling `.next()` directly.

### Pattern 3: Use distinctUntilChanged for Expensive Operations

If subscriptions trigger expensive operations, prevent redundant emissions:

```typescript
this.userPreferences.getPanelOrder()
  .pipe(
    distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    takeUntil(this.destroy$)
  )
  .subscribe(order => {
    this.expensiveRenderOperation(order);
  });
```

### Pattern 4: Debounce Frequent Saves

For operations that might fire rapidly (like drag-drop), debounce saves:

```typescript
private saveOrder$ = new Subject<string[]>();

ngOnInit(): void {
  this.saveOrder$.pipe(
    debounceTime(300),
    takeUntil(this.destroy$)
  ).subscribe(order => {
    this.userPreferences.savePanelOrder(order);
  });
}

onDrag(order: string[]): void {
  this.saveOrder$.next(order);  // Debounced
}
```

---

## Handling New Panels Added After Preferences Saved

### Problem Statement

User saves preferences with panels `[A, B, C]`. Later, a new panel `D` is added to the app. What happens?

### Current Solution (Already Implemented!)

The `mergePanelOrder()` method handles this elegantly:

1. **Load stored order:** `[A, B, C]`
2. **Compare with defaults:** `[A, D, B, C]` (D inserted between A and B)
3. **Result:** `[A, D, B, C]` - D appears at its "natural" position

**Algorithm:**
```typescript
private mergePanelOrder(stored: string[], defaults: string[]): string[] {
  // 1. Remove panels that no longer exist in defaults
  const result = stored.filter(panelId => defaultsSet.has(panelId));

  // 2. Insert new panels at their relative position
  for (const panelId of defaults) {
    if (!resultSet.has(panelId)) {
      // Find previous panel in defaults that exists in result
      // Insert after that panel
    }
  }

  return result;
}
```

### What Needs Updating

The `DEFAULT_PANEL_ORDER` array is outdated:

```typescript
// Current (outdated)
private readonly DEFAULT_PANEL_ORDER = [
  'manufacturer-model-picker',
  'statistics-1',
  'statistics-2'
];

// Should be updated to match actual panels
private readonly DEFAULT_PANEL_ORDER = [
  'query-control',
  'manufacturer-model-picker',
  'statistics-1',
  'dockview-statistics',
  'chart-body-class',
  'chart-year',
  'results-table'
];
```

### For Collapsed Panels: No Special Handling Needed

New panels should NOT be collapsed by default. The current logic handles this correctly:
- Stored collapsed: `['A']`
- New panel `D` added
- `D` is not in stored collapsed, so it's expanded by default

---

## Recommended Refactoring

### Phase 1: Add Synchronous Getters (High Priority)

```typescript
// Add to UserPreferencesService

getCurrentPanelOrder(): string[] {
  return this.panelOrderSubject.getValue();
}

getCurrentCollapsedPanels(): string[] {
  return this.collapsedPanelsSubject.getValue();
}

isCollapsed(panelId: string): boolean {
  return this.collapsedPanelsSubject.getValue().includes(panelId);
}
```

### Phase 2: Update Default Panel Order (High Priority)

Update `DEFAULT_PANEL_ORDER` to match actual panels used in the application.

### Phase 3: Clean Up Dead Backend Code (Medium Priority)

Either implement the backend API or remove the dead code that adds 5-second timeout on every app load:

```typescript
// Current - tries backend, waits 5 seconds, falls back to localStorage
this.loadFromBackendApi().pipe(
  timeout(5000),  // 5 second delay!
  catchError(() => of(this.loadFromLocalStorage()))
).subscribe(...)

// Option A: Remove backend code entirely (use localStorage only)
// Option B: Implement actual backend API
```

### Phase 4: Add Preference Versioning (Low Priority)

For future-proofing, add schema versioning:

```typescript
interface PreferencesV1 {
  version: 1;
  panelOrder: string[];
  collapsedPanels: string[];
}

private migratePreferences(stored: any): PreferencesV1 {
  if (!stored.version) {
    // Migrate from unversioned format
    return { version: 1, ...stored };
  }
  return stored;
}
```

---

## Usage Patterns for Panel Host Components

### Recommended Pattern for Panel Order

```typescript
@Component({ ... })
export class PanelHostComponent implements OnInit, OnDestroy {
  panels: PanelConfig[] = [];
  private destroy$ = new Subject<void>();

  constructor(private userPreferences: UserPreferencesService) {}

  ngOnInit(): void {
    // Subscribe for reactive updates
    this.userPreferences.getPanelOrder()
      .pipe(takeUntil(this.destroy$))
      .subscribe(order => {
        this.panels = this.sortPanelsByOrder(this.panels, order);
      });
  }

  onDrop(event: CdkDragDrop<PanelConfig[]>): void {
    // Use synchronous getter to get current order
    const currentOrder = this.userPreferences.getCurrentPanelOrder();

    // Calculate new order
    const newOrder = [...currentOrder];
    moveItemInArray(newOrder, event.previousIndex, event.currentIndex);

    // Save (this will trigger the subscription above)
    this.userPreferences.savePanelOrder(newOrder);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

### Recommended Pattern for Collapsed State

```typescript
@Component({ ... })
export class CollapsiblePanelComponent implements OnInit, OnDestroy {
  @Input() panelId!: string;
  isCollapsed = false;
  private destroy$ = new Subject<void>();

  constructor(private userPreferences: UserPreferencesService) {}

  ngOnInit(): void {
    // Subscribe for reactive updates
    this.userPreferences.getCollapsedPanels()
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.isCollapsed = collapsed.includes(this.panelId);
      });
  }

  toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;

    // Use synchronous getter
    const current = this.userPreferences.getCurrentCollapsedPanels();
    const updated = this.isCollapsed
      ? [...current, this.panelId]
      : current.filter(id => id !== this.panelId);

    this.userPreferences.saveCollapsedPanels(updated);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

---

## Angular Signals Alternative (Future Consideration)

Angular 16+ introduces Signals as a simpler alternative to BehaviorSubject for state management:

```typescript
// Future refactoring option (Angular 16+)
@Injectable({ providedIn: 'root' })
export class UserPreferencesService {
  private panelOrder = signal<string[]>(this.loadPanelOrder());

  // Read (reactive)
  readonly panelOrder$ = toObservable(this.panelOrder);

  // Read (synchronous) - Signals are inherently synchronous!
  getCurrentPanelOrder(): string[] {
    return this.panelOrder();
  }

  // Write
  savePanelOrder(order: string[]): void {
    this.panelOrder.set(order);
    this.persistToStorage('panelOrder', order);
  }
}
```

**Benefits:**
- Synchronous by default (no `getValue()` needed)
- No infinite loop risk (signals don't work like observables)
- Better integration with Angular's change detection

**Consideration:** Only pursue if the project upgrades to Angular 16+ and adopts signals broadly.

---

## Summary of Recommendations

| Priority | Recommendation | Effort | Impact |
|----------|----------------|--------|--------|
| **High** | Add synchronous getters (`getCurrentPanelOrder()`, `getCurrentCollapsedPanels()`) | Low | Prevents infinite loops, cleaner code |
| **High** | Update `DEFAULT_PANEL_ORDER` to match actual panels | Low | Correct new panel positioning |
| **Medium** | Remove dead backend API code or implement it | Medium | Eliminates 5-second delay |
| **Low** | Add preference versioning/migration | Medium | Future-proofs schema changes |
| **Low** | Consider Angular Signals for next major refactor | High | Modern pattern, cleaner API |

---

## Sources

- [Angular University: Observable Data Services Pitfalls](https://blog.angular-university.io/how-to-build-angular2-apps-using-rxjs-observable-data-services-pitfalls-to-avoid/) - Subject exposure, infinite loop prevention
- [DEV: BehaviorSubject and LocalStorage Sync](https://dev.to/saulodias/browser-storage-and-behaviorsubject-achieving-consistent-state-in-angular-through-storage-decorators-1l0l) - Storage synchronization patterns
- [Learn RxJS: BehaviorSubject](https://www.learnrxjs.io/learn-rxjs/subjects/behaviorsubject) - getValue() patterns
- [DEV: Infinite Loop Prevention in Angular](https://dev.to/chintanonweb/infinite-loops-finite-solutions-guarding-your-angular-apps-stability-2fh9) - Loop prevention strategies
- [Medium: Angular Signals as BehaviorSubject Alternative](https://medium.com/@lielshani/stop-using-behaviorsubject-in-every-angular-service-theres-a-better-way-27a93c8b0cd4) - Modern alternatives
- Existing codebase: `/home/odin/projects/golden-extension/frontend/src/framework/services/user-preferences.service.ts`
- Existing study: `/home/odin/projects/golden-extension/USER-PREFERENCE-SERVICE-STUDY.md`
