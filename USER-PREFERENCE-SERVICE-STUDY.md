# UserPreferencesService Study

This document provides a thorough analysis of the `UserPreferencesService`, documenting its current implementation, architecture decisions, known issues, and recommendations for improvement.

---

## Overview

**File:** `frontend/src/framework/services/user-preferences.service.ts`

**Purpose:** Persists user-specific application state across sessions, including:
- Panel order (drag-drop reordering)
- Collapsed panel state
- GoldenLayout configuration

**Status:** Least developed service in the application. Works but has architectural issues and missing features.

---

## Architecture

### Storage Strategy (Dual-Backend)

```
┌─────────────────────────────────────────────────────────────┐
│                    UserPreferencesService                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐                 │
│  │ BehaviorSubject │    │ BehaviorSubject │                 │
│  │  panelOrder$    │    │ collapsedPanels$│                 │
│  └────────┬────────┘    └────────┬────────┘                 │
│           │                      │                          │
│           ▼                      ▼                          │
│  ┌─────────────────────────────────────────┐                │
│  │         fullPreferences (in-memory)      │                │
│  │  {                                       │                │
│  │    automobiles: {                        │                │
│  │      panelOrder: [...],                  │                │
│  │      collapsedPanels: [...],             │                │
│  │      goldenLayoutConfig: {...}           │                │
│  │    },                                    │                │
│  │    agriculture: { ... }                  │                │
│  │  }                                       │                │
│  └─────────────────┬───────────────────────┘                │
│                    │                                        │
│         ┌─────────┴─────────┐                               │
│         ▼                   ▼                               │
│  ┌─────────────┐    ┌─────────────┐                         │
│  │ Backend API │    │ localStorage│                         │
│  │  (primary)  │    │ (fallback)  │                         │
│  └─────────────┘    └─────────────┘                         │
└─────────────────────────────────────────────────────────────┘
```

### Key Design Decisions

1. **Domain-Aware Namespacing**
   - Keys are prefixed with domain: `prefs:automobiles:panelOrder`
   - Supports multi-domain applications (automobiles, agriculture)
   - Domain extracted from URL path at service initialization

2. **BehaviorSubject Pattern**
   - Emits current value immediately on subscription
   - Enables reactive UI updates when preferences change
   - **Issue:** Creates infinite loop potential (see Known Issues)

3. **Graceful Degradation**
   - Checks localStorage availability (private browsing, quota)
   - Falls back silently when storage unavailable
   - Backend API timeout with localStorage fallback

---

## API Reference

### Public Methods

| Method | Signature | Description |
|--------|-----------|-------------|
| `getPanelOrder()` | `Observable<string[]>` | Returns panel order stream |
| `getCollapsedPanels()` | `Observable<string[]>` | Returns collapsed panels stream |
| `savePanelOrder(order)` | `void` | Persists new panel order |
| `saveCollapsedPanels(panels)` | `void` | Persists collapsed state |
| `reset(domain?)` | `void` | Resets domain to defaults |
| `saveGoldenLayoutConfig(config)` | `void` | Persists GoldenLayout config |
| `loadGoldenLayoutConfig()` | `any \| null` | Loads GoldenLayout config |
| `clearGoldenLayoutConfig()` | `void` | Removes GoldenLayout config |

### Storage Keys

```
localStorage keys:
  prefs:automobiles:panelOrder         → string[]
  prefs:automobiles:collapsedPanels    → string[]
  prefs:automobiles:goldenLayoutConfig → LayoutConfig

  prefs:agriculture:panelOrder         → string[]
  prefs:agriculture:collapsedPanels    → string[]
  prefs:agriculture:goldenLayoutConfig → LayoutConfig
```

### Backend API Endpoints

```
GET  /api/preferences/v1/:userId  → Full preferences object
POST /api/preferences/v1/:userId  → Save full preferences object
```

**Note:** `userId` is hardcoded to `'default'` (no authentication yet).

---

## Usage Examples

### In Components

```typescript
// collapsible-panel-wrapper.component.ts
constructor(private userPreferences: UserPreferencesService) {}

ngOnInit(): void {
  // Subscribe to collapsed state changes
  this.userPreferences.getCollapsedPanels()
    .pipe(takeUntil(this.destroy$))
    .subscribe(collapsedPanels => {
      this.isCollapsed = collapsedPanels.includes(this.panelId);
    });
}

toggleCollapse(): void {
  this.isCollapsed = !this.isCollapsed;
  this.saveCollapseState();
}

private saveCollapseState(): void {
  // IMPORTANT: Use take(1) to prevent infinite loop
  this.userPreferences.getCollapsedPanels()
    .pipe(take(1))  // ← Critical!
    .subscribe(current => {
      const set = new Set(current || []);
      this.isCollapsed ? set.add(this.panelId) : set.delete(this.panelId);
      this.userPreferences.saveCollapsedPanels(Array.from(set));
    });
}
```

### In Discover Components

```typescript
// automobile-discover.component.ts
constructor(private userPreferences: UserPreferencesService) {}

ngAfterViewInit(): void {
  // Load saved GoldenLayout config or use default
  const savedLayout = this.userPreferences.loadGoldenLayoutConfig();
  if (savedLayout) {
    this.goldenLayout.loadLayout(savedLayout);
  } else {
    this.goldenLayout.loadLayout(this.getDefaultLayoutConfig());
  }

  // Save layout on changes (debounced)
  this.goldenLayout.on('stateChanged', () => {
    const config = this.goldenLayout.saveLayout();
    this.userPreferences.saveGoldenLayoutConfig(config);
  });
}

resetLayout(): void {
  this.userPreferences.clearGoldenLayoutConfig();
  this.goldenLayout.loadLayout(this.getDefaultLayoutConfig());
}
```

---

## Known Issues

### 1. Infinite Loop with BehaviorSubject (CRITICAL)

**Problem:** Subscribing to `getCollapsedPanels()` and then calling `saveCollapsedPanels()` creates an infinite loop because `saveCollapsedPanels()` calls `.next()` on the same BehaviorSubject.

**Symptom:** "Maximum call stack size exceeded" error

**Affected Code:**
```typescript
// BAD - Creates infinite loop
private saveCollapseState(): void {
  this.userPreferences.getCollapsedPanels()
    .pipe(takeUntil(this.destroy$))  // ← Stays subscribed!
    .subscribe(current => {
      // ... modify ...
      this.userPreferences.saveCollapsedPanels(modified);  // ← Triggers subscription again!
    });
}
```

**Solution:** Use `take(1)` to complete immediately:
```typescript
// GOOD - Completes after first value
private saveCollapseState(): void {
  this.userPreferences.getCollapsedPanels()
    .pipe(take(1))  // ← Completes immediately
    .subscribe(current => {
      // ... modify ...
      this.userPreferences.saveCollapsedPanels(modified);  // Safe now
    });
}
```

**Recommendation:** Add synchronous getter methods to avoid this pattern entirely:
```typescript
// Proposed API addition
getCurrentCollapsedPanels(): string[] {
  return this.collapsedPanelsSubject.getValue();
}
```

### 2. Domain Extraction is Static

**Problem:** Domain is extracted once at service construction from `window.location.pathname`. If user navigates between domains without page reload, preferences may be saved to wrong domain.

**Current Code:**
```typescript
private currentDomain = this.extractCurrentDomain();  // Only called once!
```

**Impact:** Low in current app (full page navigation), but would be problematic for SPA navigation between domains.

**Recommendation:** Extract domain dynamically or inject via route resolver.

### 3. No User Authentication

**Problem:** Backend API uses hardcoded `userId = 'default'`, meaning all users share the same preferences.

**Current Code:**
```typescript
private userId = 'default';  // Hardcoded

private loadFromBackendApi(): Observable<any> {
  return this.http.get<any>(`/api/preferences/v1/${this.userId}`);
}
```

**Recommendation:** Integrate with authentication service when available.

### 4. Backend API Not Implemented

**Problem:** The backend API endpoints (`/api/preferences/v1/:userId`) are proxied but there's no actual backend implementation. All requests timeout and fall back to localStorage.

**Current Behavior:**
```
Constructor → loadFromBackendApi() → timeout(5000) → catchError → localStorage
```

**Recommendation:** Either implement backend API or remove the dead code.

### 5. No Preference Versioning/Migration

**Problem:** If preference schema changes (new panels added, panels renamed), old saved preferences may cause issues.

**Partial Mitigation:** `mergePanelOrder()` handles new panels by inserting them at relative positions. But renamed or removed panels are silently dropped.

**Recommendation:** Add schema version and migration support.

### 6. GoldenLayout Config Can Become Stale

**Problem:** Saved GoldenLayout config references component types by string. If component types are renamed or removed, loading fails.

**Current Handling:**
```typescript
try {
  this.goldenLayout.loadLayout(savedLayout);
} catch (e) {
  console.error('Failed to load GoldenLayout config, clearing and retrying with default:', e);
  this.userPreferences.clearGoldenLayoutConfig();
  this.goldenLayout.loadLayout(this.getDefaultLayoutConfig());
}
```

**Recommendation:** Validate config before loading, provide user feedback.

---

## Default Values

```typescript
private readonly DEFAULT_PANEL_ORDER = [
  'manufacturer-model-picker',
  'statistics-1',
  'statistics-2'
];

private readonly DEFAULT_COLLAPSED_PANELS: string[] = [];
```

**Note:** These defaults are outdated. The actual panels in `automobile-discover` are:
- `query-control`
- `manufacturer-model-picker`
- `statistics-1`
- `dockview-statistics`
- `chart-body-class`
- `chart-year`
- `results-table`

---

## Dependencies

### Injected Services
- `HttpClient` - For backend API calls

### RxJS Operators Used
- `BehaviorSubject` - Reactive state management
- `catchError` - Error handling
- `timeout` - API timeout
- `of` - Fallback values

### External Dependencies
- `localStorage` - Browser storage API
- `window.location` - Domain extraction

---

## File Statistics

| Metric | Value |
|--------|-------|
| Lines of Code | 614 |
| Public Methods | 8 |
| Private Methods | 12 |
| BehaviorSubjects | 2 |
| Storage Backends | 2 (localStorage, HTTP API) |

---

## Recommendations for Improvement

### High Priority

1. **Add Synchronous Getters**
   ```typescript
   getCurrentPanelOrder(): string[] {
     return this.panelOrderSubject.getValue();
   }

   getCurrentCollapsedPanels(): string[] {
     return this.collapsedPanelsSubject.getValue();
   }
   ```

2. **Update Default Panel Order**
   - Sync with actual panels used in discover components

3. **Either Implement Backend API or Remove Dead Code**
   - Currently adds 5-second delay on every app load

### Medium Priority

4. **Add Preference Schema Versioning**
   ```typescript
   interface PreferencesV2 {
     version: 2;
     panelOrder: string[];
     collapsedPanels: string[];
     goldenLayoutConfig: LayoutConfig;
   }
   ```

5. **Dynamic Domain Detection**
   - Use Router events to update domain on navigation

6. **Add Observable for GoldenLayout Config**
   - Currently only has synchronous load/save

### Low Priority

7. **Add Preference Export/Import**
   - Allow users to backup/restore preferences

8. **Add Preference Reset UI**
   - Expose `reset()` method in settings panel

9. **Add Telemetry/Analytics Hooks**
   - Track which preferences users change most

---

## Testing Considerations

### Unit Test Scenarios

1. **localStorage Available**
   - Save/load preferences
   - Domain namespacing works
   - Defaults returned when empty

2. **localStorage Unavailable (Private Browsing)**
   - Service continues working with in-memory defaults
   - No errors thrown

3. **Backend API Available**
   - Preferences loaded from API
   - Preferences saved to API

4. **Backend API Timeout**
   - Falls back to localStorage after 5 seconds

5. **Corrupted Data**
   - Invalid JSON in localStorage handled gracefully
   - Falls back to defaults

### E2E Test Scenarios

1. **Panel Order Persistence**
   - Drag panel, refresh, verify order retained

2. **Collapse State Persistence**
   - Collapse panel, refresh, verify still collapsed

3. **GoldenLayout Persistence**
   - Rearrange layout, refresh, verify layout retained

4. **Reset Functionality**
   - Reset preferences, verify defaults restored

---

## Consumers

| Component/Service | Methods Used |
|-------------------|--------------|
| `CollapsiblePanelWrapperComponent` | `getCollapsedPanels()`, `saveCollapsedPanels()` |
| `AutomobileDiscoverComponent` | `loadGoldenLayoutConfig()`, `saveGoldenLayoutConfig()`, `clearGoldenLayoutConfig()` |

---

## Related Files

- `frontend/src/framework/services/user-preferences.service.ts` - Main service
- `frontend/proxy.conf.js` - API proxy configuration
- `frontend/src/framework/components/collapsible-panel-wrapper/` - Primary consumer
- `frontend/src/app/features/automobile/automobile-discover/` - Primary consumer

---

## Conclusion

The `UserPreferencesService` is functional but needs refinement:

1. **Immediate Fix Needed:** Infinite loop potential with BehaviorSubject pattern
2. **Dead Code:** Backend API code that never succeeds
3. **Stale Defaults:** Panel order defaults don't match actual panels
4. **Missing Features:** Synchronous getters, versioning, migration

The service demonstrates good patterns (graceful degradation, domain namespacing) but has grown organically without a clear roadmap. A focused refactoring effort would significantly improve maintainability and developer experience.
