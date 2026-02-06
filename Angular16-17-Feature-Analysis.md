# Angular 16-17 Feature Analysis

## New Features Added

### Angular 17

| Feature | Description | Status in Codebase |
|---------|-------------|-------------------|
| **Built-in Control Flow (@if, @for, @switch)** | New template syntax replacing *ngIf, *ngFor, *ngSwitch | Not yet used |
| **Deferrable Views (@defer)** | Lazy load template sections with triggers | Not yet used |
| **Signals (Stable)** | Reactive primitive for fine-grained change detection | Not yet used |
| **New Application Builder (esbuild)** | Faster builds with esbuild | Not yet enabled |
| **View Transitions API** | Smooth page transitions | Not yet used |
| **SSR Improvements** | Hydration, partial hydration | N/A (SPA) |
| **Standalone by Default** | New projects are standalone by default | Already using standalone |

---

## Deprecated Features

| Feature | Version | Replacement |
|---------|---------|-------------|
| `*ngIf`, `*ngFor`, `*ngSwitch` | 17+ | `@if`, `@for`, `@switch` |
| `NgModule` for new apps | 17+ | Standalone components (default) |
| `ApplicationConfig.providers` | 17+ | `provideRouter()`, `provideHttpClient()` |
| `@angular/http` (legacy) | Removed | `@angular/common/http` |

---

## Codebase Status

### Already Modern
- Standalone components used extensively
- Using `@Input({ required: true })` for compile-time validation
- Using `providedIn: 'root'` correctly
- Modern `createComponent()` for dynamic components

### Modernization Opportunities

#### 1. Built-in Control Flow Migration

**Current (*ngIf pattern):**
```html
<div *ngIf="condition; else elseBlock">
  Content when true
</div>
<ng-template #elseBlock>
  Content when false
</ng-template>
```

**Modernized (@if):**
```html
@if (condition) {
  <div>Content when true</div>
} @else {
  <div>Content when false</div>
}
```

#### 2. *ngFor to @for Migration

**Current (*ngFor pattern):**
```html
<ul>
  <li *ngFor="let item of items; trackBy: trackByFn">
    {{ item.name }}
  </li>
</ul>
```

**Modernized (@for with track):**
```html
<ul>
  @for (item of items; track item.id) {
    <li>{{ item.name }}</li>
  } @empty {
    <li>No items found</li>
  }
</ul>
```

#### 3. *ngSwitch to @switch Migration

**Current (*ngSwitch pattern):**
```html
<div [ngSwitch]="status">
  <span *ngSwitchCase="'active'">Active</span>
  <span *ngSwitchCase="'pending'">Pending</span>
  <span *ngSwitchDefault>Unknown</span>
</div>
```

**Modernized (@switch):**
```html
@switch (status) {
  @case ('active') {
    <span>Active</span>
  }
  @case ('pending') {
    <span>Pending</span>
  }
  @default {
    <span>Unknown</span>
  }
}
```

#### 4. Deferrable Views (@defer)

**New Feature - Lazy Loading Templates:**
```html
@defer (on viewport) {
  <app-heavy-component />
} @placeholder {
  <div>Loading placeholder...</div>
} @loading (minimum 500ms) {
  <app-spinner />
} @error {
  <div>Failed to load</div>
}
```

**Trigger Options:**
- `on idle` - Load when browser is idle
- `on viewport` - Load when entering viewport
- `on interaction` - Load on user interaction
- `on hover` - Load on mouse hover
- `on immediate` - Load immediately after non-deferred content
- `on timer(500ms)` - Load after delay
- `when condition` - Load when condition is true

#### 5. Signals Migration (Stable in 17)

**Current (BehaviorSubject pattern):**
```typescript
private readonly stateSubject = new BehaviorSubject<State>(initialState);
public readonly state$ = this.stateSubject.asObservable();

updateState(newState: State) {
  this.stateSubject.next(newState);
}
```

**Modernized (Signals):**
```typescript
import { signal, computed, effect } from '@angular/core';

public state = signal<State>(initialState);
public derivedValue = computed(() => this.state().someProperty);

constructor() {
  effect(() => {
    console.log('State changed:', this.state());
  });
}

updateState(newState: State) {
  this.state.set(newState);
}
```

#### 6. New Application Builder (esbuild)

**In angular.json:**
```json
{
  "architect": {
    "build": {
      "builder": "@angular-devkit/build-angular:application",
      "options": {
        "outputPath": "dist/app",
        "browser": "src/main.ts"
      }
    }
  }
}
```

---

## Migration Strategy

### Phase 1 (Immediate - Angular 17)
1. Verify build passes with Angular 17
2. Test existing functionality
3. Enable esbuild builder for faster builds (optional)

### Phase 2 (Short-term)
1. Run Angular CLI migration for control flow syntax:
   ```bash
   ng generate @angular/core:control-flow
   ```
2. Gradually adopt `@if`, `@for`, `@switch` in templates
3. Add `@defer` for heavy components (charts, tables)

### Phase 3 (Medium-term)
1. Convert key services to use Signals
2. Use `computed()` for derived state
3. Replace simple BehaviorSubjects with signals
4. Keep RxJS for complex async operations (HTTP, WebSocket)

### Phase 4 (Long-term)
1. Full Signal adoption where beneficial
2. Implement view transitions for route changes
3. Consider SSR if needed for SEO

---

## Built-in Control Flow Quick Reference

```html
<!-- @if with else -->
@if (user) {
  <p>Welcome, {{ user.name }}!</p>
} @else {
  <p>Please log in</p>
}

<!-- @for with track and empty -->
@for (item of items; track item.id; let idx = $index, let first = $first) {
  <div [class.first]="first">{{ idx }}: {{ item.name }}</div>
} @empty {
  <div>No items</div>
}

<!-- @switch -->
@switch (userRole) {
  @case ('admin') { <admin-panel /> }
  @case ('user') { <user-dashboard /> }
  @default { <guest-view /> }
}

<!-- @defer with multiple triggers -->
@defer (on viewport; on timer(5s)) {
  <lazy-component />
} @placeholder (minimum 200ms) {
  <skeleton-loader />
}
```

---

## Signals Quick Reference

```typescript
import { signal, computed, effect, untracked } from '@angular/core';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';

// Writable signal
const count = signal(0);
count.set(5);           // Set value
count.update(v => v+1); // Update based on previous

// Computed signal (read-only, auto-tracked)
const doubled = computed(() => count() * 2);

// Effect (side effects when signals change)
effect(() => {
  console.log(`Count is now ${count()}`);
});

// Untracked read (don't track this dependency)
effect(() => {
  const c = count();
  const other = untracked(() => otherSignal());
});

// Convert Observable to Signal
const dataSignal = toSignal(this.http.get<Data[]>('/api'), {
  initialValue: []
});

// Convert Signal to Observable
const count$ = toObservable(count);
```

---

## Migration Commands

```bash
# Migrate to control flow syntax
ng generate @angular/core:control-flow

# Migrate to esbuild application builder
ng update @angular/cli --name=use-application-builder
```

---

## References

- [Angular 17 Release Blog](https://blog.angular.io/introducing-angular-v17-4d7ef38c72e8)
- [Built-in Control Flow Guide](https://angular.dev/guide/templates/control-flow)
- [Deferrable Views Guide](https://angular.dev/guide/defer)
- [Signals Guide](https://angular.dev/guide/signals)
- [Migration Guide to v17](https://v17.angular.io/guide/update-to-version-17)
