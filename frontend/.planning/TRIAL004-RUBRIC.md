# Trial 004 Implementation Rubric

**Purpose:** Evaluation criteria for assessing implementation quality against design document.

---

## Scoring Scale

| Score | Meaning |
|-------|---------|
| 0 | Not implemented / Fails completely |
| 1 | Partially implemented / Works with issues |
| 2 | Fully implemented / Works correctly |

---

## Category 1: CDK Drag-Drop Implementation (20 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 1.1 | `CdkDropList` and `CdkDrag` imported in component | 2 | Check imports array |
| 1.2 | `cdkDropList` applied to container element | 2 | Inspect template |
| 1.3 | `cdkDrag` applied to each panel wrapper (not content) | 2 | Inspect template |
| 1.4 | `cdkDragHandle` on drag handle element | 2 | Inspect CollapsiblePanelWrapper template |
| 1.5 | `cdkDragHandle` is descendant of `cdkDrag` element | 2 | Verify DOM hierarchy |
| 1.6 | `track panelId` used (not `track $index`) | 2 | Inspect @for expression |
| 1.7 | `moveItemInArray()` called in drop handler | 2 | Inspect onPanelDrop method |
| 1.8 | Visual feedback styles defined (.cdk-drag-preview, etc.) | 2 | Check component styles |
| 1.9 | Panels can be dragged by handle only | 2 | Manual test |
| 1.10 | Panel order updates visually after drop | 2 | Manual test |

---

## Category 2: Template Rendering (12 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 2.1 | `@for` loop iterates over `panelOrder` array | 2 | Inspect template |
| 2.2 | `@switch` selects correct component per panel ID | 2 | Inspect template |
| 2.3 | Each case wraps content in CollapsiblePanelWrapper | 2 | Inspect template |
| 2.4 | Component inputs are bound correctly | 2 | Check bindings |
| 2.5 | Component outputs are bound correctly | 2 | Check event bindings |
| 2.6 | No unused imports in component | 2 | Check warnings |

---

## Category 3: Panel Collapse (10 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 3.1 | Collapse button toggles panel content visibility | 2 | Manual test |
| 3.2 | Collapsed panel shows only header | 2 | Visual inspection |
| 3.3 | Collapsing frees vertical space (other panels grow) | 2 | Visual inspection |
| 3.4 | Expand button restores panel content | 2 | Manual test |
| 3.5 | Collapse state isolated per panel | 2 | Collapse one, others unaffected |

---

## Category 4: Preference Persistence (14 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 4.1 | Panel order saved after drag-drop | 2 | Check localStorage |
| 4.2 | Panel order restored on page load | 2 | Refresh page |
| 4.3 | Collapsed state saved on toggle | 2 | Check localStorage |
| 4.4 | Collapsed state restored on page load | 2 | Refresh page |
| 4.5 | New panels merged correctly | 2 | Add panel to defaults, refresh |
| 4.6 | No infinite loop on save | 2 | Console should not show stack error |
| 4.7 | Reset button restores defaults | 2 | Manual test |

---

## Category 5: Code Quality (14 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 5.1 | No TypeScript errors | 2 | `ng build` output |
| 5.2 | No console errors at runtime | 2 | Browser console |
| 5.3 | Components use OnPush change detection | 2 | Check decorator |
| 5.4 | Subscriptions cleaned up on destroy | 2 | Check ngOnDestroy |
| 5.5 | No unnecessary abstractions | 2 | Code review |
| 5.6 | Clear separation of concerns | 2 | Code review |
| 5.7 | Consistent with Angular 17 idioms | 2 | Code review |

---

## Category 6: Architectural Alignment (10 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 6.1 | GoldenLayout removed from discover component | 2 | Check imports |
| 6.2 | PanelRegistryService not used | 2 | Check DI constructor |
| 6.3 | Simple panel metadata instead of complex definitions | 2 | Check panel definitions file |
| 6.4 | UserPreferencesService has sync getters (if added) | 2 | Check service methods |
| 6.5 | Dockview panel removed | 2 | Check panel list |

---

## Scoring Summary

| Category | Max Points |
|----------|------------|
| CDK Drag-Drop Implementation | 20 |
| Template Rendering | 12 |
| Panel Collapse | 10 |
| Preference Persistence | 14 |
| Code Quality | 14 |
| Architectural Alignment | 10 |
| **TOTAL** | **80** |

---

## Passing Thresholds

| Score | Grade | Meaning |
|-------|-------|---------|
| 72-80 | A | Excellent - Production ready |
| 64-71 | B | Good - Minor polish needed |
| 56-63 | C | Acceptable - Refinement needed |
| 48-55 | D | Poor - Significant issues |
| < 48 | F | Fail - Does not meet requirements |

---

## Verification Checklist

Before marking implementation complete:

- [ ] `ng build` succeeds without errors
- [ ] `ng serve` shows no console errors
- [ ] Panels display in correct initial order
- [ ] Drag handle cursor changes to grab/grabbing
- [ ] Panels can be reordered via drag
- [ ] Dropped panel stays at new position
- [ ] Page refresh preserves order
- [ ] Collapse button works on each panel
- [ ] Collapsed panels free vertical space
- [ ] Page refresh preserves collapsed state
- [ ] Reset button restores default order
- [ ] No infinite loop errors in console

---

## Notes

- Score each criterion as 0, 1, or 2
- Document any deviations from design with rationale
- Flag any criteria that cannot be evaluated
