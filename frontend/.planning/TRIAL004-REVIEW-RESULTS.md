# Trial 004 Design Review Results

**Review Date:** 2026-02-06
**Reviewers:** 5 Independent Agent Panels
**Documents Reviewed:**
- TRIAL004-DESIGN.md
- TRIAL004-RUBRIC.md
- CDK-DRAG-DROP-RESEARCH.md
- COMPONENT-RENDERING-RESEARCH.md
- PANEL-REGISTRY-RESEARCH.md
- PREFERENCE-PERSISTENCE-RESEARCH.md

---

## Voting Summary

| Reviewer | Vote | Conditions |
|----------|------|------------|
| Angular Best Practices | **NO** | Remove Decision 4 (sync getters anti-pattern), clarify Decision 3 |
| Architecture & Design | **CONDITIONAL YES** | Reconcile research contradiction, implement stated decisions |
| Edge Cases | **NO** | Fix DEFAULT_PANEL_ORDER mismatch bug |
| CDK Drag-Drop Specialist | **YES** | Add `cdkScrollable`, `touch-action` CSS, verify handle imports |
| State Persistence | **CONDITIONAL YES** | Remove 5-second backend timeout, fix defaults |

### Final Tally
- **YES**: 1
- **CONDITIONAL YES**: 2
- **NO**: 2

---

## Consensus: AMEND DESIGN BEFORE PROCEEDING

The design requires amendments before implementation can proceed. The reviewers identified several critical issues that must be resolved.

---

## Critical Issues (Must Fix)

### Issue 1: `DEFAULT_PANEL_ORDER` Mismatch (HIGH)

**Identified by:** Edge Cases Reviewer, State Persistence Reviewer

**Problem:** `UserPreferencesService.DEFAULT_PANEL_ORDER` contains stale panel IDs:
```typescript
// Current (WRONG)
private readonly DEFAULT_PANEL_ORDER = [
  'manufacturer-model-picker',
  'statistics-1',   // Does not exist!
  'statistics-2'    // Does not exist!
];

// Actual panels in AUTOMOBILE_PANEL_DEFINITIONS:
['query-control', 'statistics', 'chart-body-class', 'chart-year',
 'manufacturer-model-picker', 'results-table']
```

**Impact:** Incorrect panel ordering for new users.

**Resolution:**
- **Option A**: Remove `DEFAULT_PANEL_ORDER` from service; always use `PanelRegistryService.getDefaultPanelOrder(domain)`
- **Option B (Recommended)**: Keep but update to match actual panels, or make domain-aware

---

### Issue 2: Decision 4 (Synchronous Getters) Controversy (HIGH)

**Identified by:** Angular Best Practices Reviewer

**Problem:** The design proposes adding `getCurrentPanelOrder()` and `getCurrentCollapsedPanels()` methods, but:
1. These methods do NOT exist in the current codebase
2. Exposing `getValue()` can encourage imperative code patterns
3. The existing `take(1)` pattern works correctly

**Opposing View (State Persistence Reviewer):** Sync getters are acceptable for read-modify-write operations and improve code clarity.

**Resolution:**
- **Option A**: Remove Decision 4 entirely; keep `take(1)` pattern
- **Option B**: Implement sync getters with clear documentation about when to use
- **Option C (Recommended)**: Implement sync getters AND document usage rules (reactive for reads, sync for mutations)

---

### Issue 3: Research vs Design Contradiction (MEDIUM)

**Identified by:** Architecture Reviewer, Angular Best Practices Reviewer

**Problem:** `COMPONENT-RENDERING-RESEARCH.md` recommends `ngComponentOutlet`, but `TRIAL004-DESIGN.md` chooses `@switch` without adequately justifying the override.

**Resolution:** Add explicit justification in design document:
```markdown
### Why @switch Over ngComponentOutlet (Research Override)

Despite research recommending ngComponentOutlet, we chose @switch because:
1. **Output handling complexity**: ngComponentOutlet requires injector workarounds for outputs
2. **Scale appropriateness**: 6 panels doesn't justify the abstraction overhead
3. **IDE support**: Full type-checking and go-to-definition in templates
4. **Reassessment trigger**: When panel count exceeds 12, or when cross-domain reuse emerges
```

---

### Issue 4: CDK Implementation Gaps (MEDIUM)

**Identified by:** CDK Drag-Drop Specialist

**Missing from design:**
1. `cdkScrollable` directive on panel-stack (required for auto-scroll during drag)
2. `touch-action: none` CSS for touch device support
3. Explicit `cdkDropListOrientation="vertical"`
4. List reordering animation CSS rule

**Resolution:** Add to TRIAL004-DESIGN.md CSS Requirements section:
```css
/* Add to panel-stack container */
.panel-stack {
  /* ... existing styles ... */
}

/* Touch device support */
.panel-container[cdkDrag] {
  touch-action: none;
}

/* List reordering animation */
.panel-stack.cdk-drop-list-dragging .panel-container:not(.cdk-drag-placeholder) {
  transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
}
```

And update template:
```html
<div class="panel-stack" cdkDropList cdkScrollable
     cdkDropListOrientation="vertical"
     [cdkDropListData]="panelOrder"
     (cdkDropListDropped)="onPanelDrop($event)">
```

---

### Issue 5: Dead Backend API Code (MEDIUM)

**Identified by:** State Persistence Reviewer

**Problem:** `UserPreferencesService` has backend API infrastructure that:
- Causes 5-second UI blocking delay
- Creates race conditions during the timeout window
- Is not actually used (backend doesn't exist)

**Resolution:**
- **Option A (Recommended)**: Remove backend API code entirely; use localStorage only
- **Option B**: Make backend call non-blocking (load from localStorage first, sync backend in background)

---

## Medium Priority Issues

### Issue 6: PanelRegistryService Fate Unclear

**Problem:** Design says "Remove PanelRegistryService" but current code still uses it.

**Resolution:** Clarify in design:
- Keep `PanelRegistryService` (it provides `getDefaultPanelOrder()` which is used)
- OR provide explicit migration steps to remove it

**Recommendation:** Keep the service; update design document to reflect reality.

---

### Issue 7: Cross-Domain Inconsistency

**Problem:** Agriculture domain uses completely different approach (no CDK drag-drop, no persistence).

**Resolution:** Add to "Open Questions" section:
```markdown
### Cross-Domain Standardization
The agriculture domain should adopt this pattern in a follow-up task.
Priority: After automobile domain is stable.
```

---

### Issue 8: Keyboard Accessibility (a11y)

**Problem:** No keyboard alternative to drag-drop reordering.

**Resolution:** Add to rubric as future enhancement, not blocking for v1.

---

## Low Priority Enhancements

1. **Multi-tab synchronization** via `StorageEvent` listener
2. **Preference versioning** for future schema migrations
3. **Custom drag preview** for complex panels (performance)
4. **Panel pinning** via `cdkDragDisabled`
5. **Collapse/expand animations**

---

## Amended Design Checklist

Before proceeding with implementation, the design must be updated:

- [ ] Fix `DEFAULT_PANEL_ORDER` to match actual panels OR remove it
- [ ] Decide on sync getters: implement or remove Decision 4
- [ ] Add justification for @switch over ngComponentOutlet
- [ ] Add `cdkScrollable` to template specification
- [ ] Add `touch-action: none` CSS
- [ ] Add `cdkDropListOrientation="vertical"` explicitly
- [ ] Remove or disable 5-second backend timeout
- [ ] Clarify PanelRegistryService fate (keep it)
- [ ] Update imports list to include `CdkScrollable` from `@angular/cdk/scrolling`

---

## Reviewer Details

### 1. Angular Best Practices Reviewer
**Focus:** Change detection, Angular 17 idioms, signals vs BehaviorSubject

**Key Findings:**
- OnPush change detection properly addressed
- `@for` + `@switch` pattern is idiomatic
- `track panelId` is correct choice
- Sync getters proposal is anti-pattern (BLOCKER)
- Signal migration should be near-term, not "future"

**Vote:** NO

---

### 2. Architecture & Design Reviewer
**Focus:** Separation of concerns, scalability, cross-domain reuse

**Key Findings:**
- Clean separation of layout container and content
- Proper CDK integration
- Well-designed UserPreferencesService
- Design contradicts its own research
- Sync getters not implemented despite being in design

**Vote:** CONDITIONAL YES

---

### 3. Edge Cases Reviewer
**Focus:** Race conditions, error handling, failure modes

**Key Findings:**
- Empty/corrupted localStorage: HANDLED
- Panel removal: HANDLED
- Rapid drag operations: PARTIAL
- Infinite loop risk: HANDLED via take(1)
- DEFAULT_PANEL_ORDER mismatch: BUG FOUND (CRITICAL)
- Multi-tab sync: NOT HANDLED
- Keyboard accessibility: NOT HANDLED

**Vote:** NO

---

### 4. CDK Drag-Drop Specialist
**Focus:** Directive imports, handle hierarchy, animations

**Key Findings:**
- Directive imports correctly emphasized
- Handle hierarchy is correct
- Track expression appropriate
- `moveItemInArray()` is correct utility
- Missing: `cdkScrollable`, touch support, explicit orientation

**Vote:** YES (with conditions)

---

### 5. State Persistence Reviewer
**Focus:** BehaviorSubject patterns, localStorage, sync getters

**Key Findings:**
- BehaviorSubject pattern is sound
- Domain isolation sufficient
- Graceful degradation works
- Merge algorithm correct
- 5-second backend timeout is blocking (RISKY)
- Stale defaults (RISKY)
- Sync getters acceptable pattern

**Vote:** CONDITIONAL YES

---

## Next Steps

1. **Author updates TRIAL004-DESIGN.md** with amendments above
2. **Re-review** amended design (abbreviated review)
3. **Proceed to implementation** once checklist complete

---

*Generated by 5 independent review agents on 2026-02-06*
