# Angular 14-16 Feature Analysis

## New Features Added

### Angular 15

| Feature | Description | Status in Codebase |
|---------|-------------|-------------------|
| **Standalone Components (Stable)** | Build components without NgModules | Already implemented in most components |
| **Directive Composition API** | Apply multiple directives to host elements | Not yet used |
| **NgOptimizedImage** | Image optimization with lazy loading | Not yet used |
| **Improved Stack Traces** | Better debugging | Automatic |

### Angular 16

| Feature | Description | Status in Codebase |
|---------|-------------|-------------------|
| **Signals (Developer Preview)** | New reactivity primitive for fine-grained change detection | Not yet used |
| **Required Inputs** | `@Input({ required: true })` for compile-time validation | Not yet used |
| **Functional Router Guards/Resolvers** | Function-based alternatives to class-based guards | Not yet used |
| **input()/output() functions** | New signal-based component communication | Not yet used |

---

## Deprecated Features

| Feature | Version | Replacement |
|---------|---------|-------------|
| ComponentFactory & NgModuleFactory APIs | 15+ | `createComponent()` |
| `providedIn: 'any'` | 15+ | `providedIn: 'root'` |
| `providedIn: NgModule` | 15+ | `providedIn: 'root'` |
| RouterLinkWithHref | 15+ | RouterLink |
| Angular Compatibility Compiler (ngcc) | Removed in 16 | Ivy-only |
| Guard/Resolver interfaces (CanActivate, Resolve, etc.) | Deprecated in 15.2 | Functional guards |

---

## Codebase Status

### Already Modern
- Standalone components used extensively (AppComponent, AutomobileDiscoverComponent, etc.)
- Using `providedIn: 'root'` correctly
- Using `InjectionToken` for DOMAIN_CONFIG
- Modern `createComponent()` for dynamic components

### Modernization Opportunities

#### 1. AgricultureModule - Migrate to Standalone

**Current (NgModule pattern):**
```typescript
@NgModule({
  declarations: [AgricultureHomeComponent, AgricultureDiscoverComponent],
  imports: [CommonModule, FormsModule, HttpClientModule, ...]
})
export class AgricultureModule { }
```

**Modernized (Standalone):**
```typescript
// agriculture.routes.ts
export const agricultureRoutes: Routes = [
  { path: '', component: AgricultureHomeComponent },
  { path: 'discover', component: AgricultureDiscoverComponent }
];

// Component with standalone: true
@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, ...],
  ...
})
export class AgricultureHomeComponent { }
```

#### 2. ResourceManagementService - Consider Signals

**Current (BehaviorSubject pattern):**
```typescript
private readonly stateSubject: BehaviorSubject<ResourceState<TFilters, TData, TStatistics>>;
public readonly state$: Observable<ResourceState<...>>;
public readonly filters$: Observable<TFilters>;
```

**Modernized (Signals):**
```typescript
import { signal, computed } from '@angular/core';

private state = signal<ResourceState>({...});
public filters = computed(() => this.state().filters);

// Hybrid approach for gradual migration
public state$ = toObservable(this.state);
```

#### 3. Required Inputs

**Current:**
```typescript
@Input() configId?: string;
@Input() domainConfig!: DomainConfig<any, any, any>;
```

**Modernized:**
```typescript
@Input({ required: true }) configId!: string;
@Input({ required: true }) domainConfig!: DomainConfig<any, any, any>;
```

#### 4. Functional Guards

**Current:** No guards implemented

**Modernized:**
```typescript
// domain.guard.ts
import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const requireDomainGuard = () => {
  const registry = inject(DomainConfigRegistry);
  const router = inject(Router);
  return registry.getCount() > 0 || router.parseUrl('/');
};

// Usage in routes
{ path: 'agriculture', loadComponent: ..., canActivate: [requireDomainGuard] }
```

---

## Migration Strategy

### Phase 1 (Immediate)
1. Convert `AgricultureModule` to standalone components
2. Add `@Input({ required: true })` where applicable
3. Verify no deprecated APIs in use

### Phase 2 (Medium-term)
1. Gradually introduce Signals in new components
2. Create wrapper utilities for hybrid Signal/Observable support
3. Add functional guards to routes

### Phase 3 (Long-term)
1. Full migration of `ResourceManagementService` to Signals
2. Complete input/output migration to signal-based API
3. Performance optimization with fine-grained change detection

---

## Signals Quick Reference

```typescript
import { signal, computed, effect } from '@angular/core';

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

// Convert to/from Observable
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
const signal = toSignal(observable$);
const obs$ = toObservable(signal);
```

---

## References

- [Angular 15 Release Notes](https://blog.angular.io/angular-v15-is-now-available-df7be7f2f4c8)
- [Angular 16 Release Notes](https://blog.angular.io/angular-v16-is-here-4d7a28ec680d)
- [Signals Guide](https://angular.dev/guide/signals)
- [Migration Guide](https://v17.angular.io/guide/update-to-version-16)
