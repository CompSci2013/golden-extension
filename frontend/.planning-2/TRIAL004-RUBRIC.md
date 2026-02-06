# Trial 004 Implementation Rubric (v2.0)

**Purpose:** Evaluation criteria for assessing implementation quality against design document v2.0.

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

## Category 4: Panel Resize (14 points) *NEW*

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 4.1 | Resize handle visible at panel bottom edge | 2 | Visual inspection |
| 4.2 | Cursor changes to `ns-resize` on handle hover | 2 | Hover over handle |
| 4.3 | Dragging handle changes panel height | 2 | Manual test |
| 4.4 | Panel respects minimum height constraint | 2 | Try to resize below minimum |
| 4.5 | Resize does not affect other panels' heights | 2 | Resize one, check others |
| 4.6 | Panel height persists after page refresh | 2 | Resize, refresh, verify |
| 4.7 | Resize works during scrolled state | 2 | Scroll container, then resize |

---

## Category 5: Preference Persistence (16 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 5.1 | Panel order saved after drag-drop | 2 | Check localStorage |
| 5.2 | Panel order restored on page load | 2 | Refresh page |
| 5.3 | Collapsed state saved on toggle | 2 | Check localStorage |
| 5.4 | Collapsed state restored on page load | 2 | Refresh page |
| 5.5 | Panel heights saved after resize | 2 | Check localStorage |
| 5.6 | Panel heights restored on page load | 2 | Refresh page |
| 5.7 | New panels merged correctly | 2 | Add panel to defaults, refresh |
| 5.8 | No infinite loop on save | 2 | Console should not show stack error |

---

## Category 6: Code Quality (14 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 6.1 | No TypeScript errors | 2 | `ng build` output |
| 6.2 | No console errors at runtime | 2 | Browser console |
| 6.3 | Components use OnPush change detection | 2 | Check decorator |
| 6.4 | Subscriptions cleaned up on destroy | 2 | Check ngOnDestroy |
| 6.5 | No unnecessary abstractions | 2 | Code review |
| 6.6 | Clear separation of concerns | 2 | Code review |
| 6.7 | Consistent with Angular 17 idioms | 2 | Code review |

---

## Category 7: Architectural Alignment (14 points)

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 7.1 | GoldenLayout removed from discover component | 2 | Check imports |
| 7.2 | PanelRegistryService not used | 2 | Check DI constructor |
| 7.3 | Simple panel metadata instead of complex definitions | 2 | Check panel definitions file |
| 7.4 | UserPreferencesService has sync getters | 2 | Check service methods |
| 7.5 | UserPreferencesService has panel heights methods | 2 | Check service methods |
| 7.6 | Dead backend API code removed | 2 | Check service for timeout |
| 7.7 | `cdkScrollable` on scrollable container | 2 | Check template |

---

## Category 8: Internal Splits (Optional) (10 points)

*Only score if panels use internal PrimeNG Splitter*

| # | Criterion | Points | How to Verify |
|---|-----------|--------|---------------|
| 8.1 | PrimeNG Splitter used inside panel content | 2 | Inspect template |
| 8.2 | Splitter has unique stateKey | 2 | Check stateKey property |
| 8.3 | Splitter resizes work independently | 2 | Manual test |
| 8.4 | Splitter does not interfere with panel drag | 2 | Drag panel containing splitter |
| 8.5 | Splitter sizes persist separately | 2 | Check localStorage |

---

## Scoring Summary

| Category | Max Points |
|----------|------------|
| CDK Drag-Drop Implementation | 20 |
| Template Rendering | 12 |
| Panel Collapse | 10 |
| Panel Resize | 14 |
| Preference Persistence | 16 |
| Code Quality | 14 |
| Architectural Alignment | 14 |
| **TOTAL (Required)** | **100** |
| Internal Splits (Optional) | 10 |
| **TOTAL (With Optional)** | **110** |

---

## Passing Thresholds

| Score | Grade | Meaning |
|-------|-------|---------|
| 90-100 | A | Excellent - Production ready |
| 80-89 | B | Good - Minor polish needed |
| 70-79 | C | Acceptable - Refinement needed |
| 60-69 | D | Poor - Significant issues |
| < 60 | F | Fail - Does not meet requirements |

---

## Verification Checklist

Before marking implementation complete:

### Core Functionality
- [ ] `ng build` succeeds without errors
- [ ] `ng serve` shows no console errors
- [ ] Panels display in correct initial order

### Drag-Drop Reordering
- [ ] Drag handle cursor changes to grab/grabbing
- [ ] Panels can be reordered via drag
- [ ] Dropped panel stays at new position
- [ ] Page refresh preserves order

### Collapse/Expand
- [ ] Collapse button works on each panel
- [ ] Collapsed panels free vertical space
- [ ] Page refresh preserves collapsed state

### Resize
- [ ] Resize handle visible at panel bottom
- [ ] Dragging handle changes panel height
- [ ] Minimum height is enforced
- [ ] Page refresh preserves custom heights

### Scrolling
- [ ] Auto-scroll works when dragging near container edges
- [ ] Resize works when container is scrolled

### Edge Cases
- [ ] No infinite loop errors in console
- [ ] Reset button restores all defaults (order, collapse, heights)
- [ ] New panel added to defaults appears correctly

---

## Notes

- Score each criterion as 0, 1, or 2
- Document any deviations from design with rationale
- Flag any criteria that cannot be evaluated
- Internal Splits category is optional (only if using PrimeNG Splitter inside panels)
