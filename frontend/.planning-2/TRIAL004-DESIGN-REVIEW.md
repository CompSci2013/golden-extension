# Trial 004 Design Review: Reorderable Resizable Collapsible Panel System (v2.0)

**Reviewer:** Claude Opus 4.5
**Date:** 2026-02-06
**Documents Reviewed:**
- TRIAL004-DESIGN.md (v2.0)
- TRIAL004-RUBRIC.md (v2.0)
- CDK-DRAG-DROP-RESEARCH.md
- COMPONENT-RENDERING-RESEARCH.md
- PANEL-REGISTRY-RESEARCH.md
- PREFERENCE-PERSISTENCE-RESEARCH.md
- PRIMENG-SPLITTER-RESEARCH.md

---

## Decision-by-Decision Review

### Decision 1: Remove GoldenLayout from Outer Container

**Verdict: SOUND**

**Analysis:**
- The rationale is well-documented: GoldenLayout wraps panels in fixed containers, preventing true collapse behavior
- The decision to replace with CSS flexbox for the outer container is appropriate
- Preserving the option to use GoldenLayout *inside* individual panels shows good nuance
- Aligns with research findings that simpler solutions are preferred for the current scale

**Research Alignment:** Consistent with PANEL-REGISTRY-RESEARCH.md which recommends simpler approaches for 6 panels.

---

### Decision 2: Use CDK Drag-Drop with Template-Driven Rendering

**Verdict: SOUND**

**Analysis:**
- The `@switch` approach is explicitly recommended by COMPONENT-RENDERING-RESEARCH.md for < 15 panels
- Correct identification that `cdkDrag` is an Angular directive requiring proper imports
- `track panelId` (not `track $index`) is correctly specified per CDK-DRAG-DROP-RESEARCH.md
- The decision table comparing alternatives is thorough and well-reasoned

**Research Alignment:** Directly follows COMPONENT-RENDERING-RESEARCH.md recommendation: "For 6 panels: @switch is appropriate."

**Minor Note:** COMPONENT-RENDERING-RESEARCH.md actually recommends migrating to `ngComponentOutlet` for the panel system, but the design document's justification for staying with `@switch` (explicit, type-safe, full IDE support) is reasonable given the output binding complexity. This is a valid deviation with documented reasoning.

---

### Decision 3: Add Drag-to-Resize Panel Height

**Verdict: SOUND**

**Analysis:**
- The decision to implement custom resize handles rather than use PrimeNG Splitter as outer container is well-justified
- The code example for `startResize()` is complete and includes proper cleanup of event listeners
- Minimum height constraint (50px) is specified
- `heightChange` output for persistence is correctly identified

**Research Alignment:** Follows PRIMENG-SPLITTER-RESEARCH.md conclusion that Splitter cannot be the outer container due to lack of reordering and collapse support.

**Strengths:**
- Memory leak prevention via explicit `removeEventListener`
- Integration with persistence system via `savePanelHeight()`

---

### Decision 4: Use PrimeNG Splitter Inside Panels (Optional)

**Verdict: SOUND**

**Analysis:**
- Clear separation of concerns: outer system handles panels, inner system handles content layout
- The example showing Splitter with unique `stateKey` per panel is correct
- Marked as optional, which is appropriate since not all panels need internal splits

**Research Alignment:** Matches PRIMENG-SPLITTER-RESEARCH.md "Recommended Integration Pattern" exactly.

---

### Decision 5: Remove PanelRegistryService (Simplify)

**Verdict: SOUND**

**Analysis:**
- PANEL-REGISTRY-RESEARCH.md explicitly states: "The registry exists but is not being used for rendering"
- The decision to keep panel metadata as a simple exported constant is appropriate
- The "reassess at 15 panels" threshold is documented

**Research Alignment:** Directly implements PANEL-REGISTRY-RESEARCH.md recommendation: "Remove PanelRegistryService - it's unused for rendering."

**Additional Validation:** The proposed `AUTOMOBILE_PANELS` constant with `defaultHeight` property extends the research recommendation appropriately for v2.0 requirements.

---

### Decision 6: Add Synchronous Getters to UserPreferencesService

**Verdict: SOUND**

**Analysis:**
- PREFERENCE-PERSISTENCE-RESEARCH.md identifies this as HIGH priority
- The rationale (eliminate infinite loop risk, reduce code from 5 lines to 1) is compelling
- The pattern showing separate read (Observable) and write (synchronous getter) paths is correct

**Research Alignment:** Implements PREFERENCE-PERSISTENCE-RESEARCH.md Phase 1 recommendation exactly.

**Strengths:**
- Addresses a documented bug pattern (infinite loops with BehaviorSubject)
- Code examples show correct usage pattern

---

### Decision 7: Keep and Enhance CollapsiblePanelWrapperComponent

**Verdict: SOUND**

**Analysis:**
- The enhancement list (resize handle, height input, minHeight constraint, heightChange output) is complete
- Import verification for `CdkDragHandle` is correctly identified
- The new inputs/outputs are well-specified

**Research Alignment:** Consistent with CDK-DRAG-DROP-RESEARCH.md requirement that `cdkDragHandle` must be a descendant of `cdkDrag`.

---

## Cross-Cutting Analysis

### Internal Consistency

| Aspect | Decisions Involved | Consistent? |
|--------|-------------------|-------------|
| Outer container | 1, 2, 3, 4 | Yes - flexbox + CDK + custom resize, Splitter only inside |
| Persistence | 3, 6, 7 | Yes - heights use same pattern as order/collapsed |
| Template approach | 2, 5 | Yes - @switch with simple metadata constant |
| Component enhancement | 3, 7 | Yes - resize handle added to wrapper |

**No contradictions found.**

### Logical Completeness

| Aspect | Addressed? | Notes |
|--------|-----------|-------|
| Panel order persistence | Yes | Existing pattern maintained |
| Collapsed state persistence | Yes | Existing pattern maintained |
| Panel height persistence | Yes | New schema key documented |
| New panel handling | Yes | Merge logic already exists per research |
| Error handling for resize | Partial | minHeight specified, but no maxHeight |
| Keyboard accessibility for resize | No | Not addressed |
| Touch device resize | No | Not addressed |

### Edge Cases

| Edge Case | Research Source | Addressed in Design? |
|-----------|-----------------|---------------------|
| Infinite loop on save | PREFERENCE-PERSISTENCE-RESEARCH | Yes - Decision 6 |
| New panel added after preferences saved | PREFERENCE-PERSISTENCE-RESEARCH | Yes - mergePanelOrder exists |
| cdkDragHandle outside cdkDrag | CDK-DRAG-DROP-RESEARCH | Yes - explicitly warned |
| track by $index causing issues | CDK-DRAG-DROP-RESEARCH | Yes - explicitly warned |
| Scrollable container auto-scroll | CDK-DRAG-DROP-RESEARCH | Yes - cdkScrollable mentioned |
| Dynamic panelSizes limitation | PRIMENG-SPLITTER-RESEARCH | N/A - Splitter only used internally |

### Angular 17 Best Practices

| Practice | Present? | Notes |
|----------|----------|-------|
| Standalone components | Implied | Component imports CDK directives |
| `@for` with `track` | Yes | Explicitly specified |
| `@switch` control flow | Yes | Used for panel rendering |
| OnPush change detection | Mentioned in rubric | Not explicit in design |
| Signal-based reactivity | Mentioned as future option | Not adopted for v2.0 |

### PrimeNG Integration

**Decision to use Splitter inside panels, not outside, is well-justified.**

The design document correctly identifies:
1. Splitter cannot combine with CDK reordering
2. Splitter has no collapse concept
3. Splitter's stateKey provides automatic size persistence

This matches PRIMENG-SPLITTER-RESEARCH.md findings exactly.

### Scalability Assessment

**"Reassess at 15 panels" threshold is reasonable.**

| Factor | Current | At 15 Panels |
|--------|---------|--------------|
| @switch cases | 6 | 15 - approaching verbose |
| Template lines | ~100 | ~250 - still manageable |
| ngComponentOutlet benefit | Low | Medium |
| Migration complexity | N/A | Low (well-documented path) |

The design explicitly documents when to revisit the decision, which is good practice.

---

## Concerns (Non-Blocking)

### Concern 1: Maximum Panel Height Not Specified

**Issue:** `minHeight` is specified (50px), but there's no `maxHeight` constraint.

**Risk:** A panel could be resized to consume the entire viewport, pushing other panels off-screen.

**Suggestion:** Consider adding `maxHeight` property or documenting why it's not needed.

**Severity:** Low - users can always resize back.

---

### Concern 2: Keyboard Accessibility for Resize

**Issue:** The resize handle uses mouse events only. Keyboard-only users cannot resize panels.

**Risk:** Accessibility compliance gap.

**Suggestion:** Consider adding keyboard support (e.g., arrow keys when handle is focused) in a future iteration.

**Severity:** Medium for enterprise applications, Low for internal tools.

---

### Concern 3: Touch Device Resize Support

**Issue:** The resize implementation uses `mousedown/mousemove/mouseup`. Touch events (`touchstart/touchmove/touchend`) are not mentioned.

**Risk:** Resize may not work on tablets.

**Suggestion:** Add touch event handling or use pointer events.

**Severity:** Low if primary use is desktop.

---

### Concern 4: Research Document Path References

**Issue:** The design document references research documents with paths like `../planning/CDK-DRAG-DROP-RESEARCH.md` and `../.planning/PANEL-REGISTRY-RESEARCH.md`. These are inconsistent (`.planning` vs `planning`).

**Risk:** Broken links in documentation.

**Suggestion:** Standardize paths to `.planning-2/` since that's the current directory.

**Severity:** Documentation hygiene only.

---

### Concern 5: Component Rendering Research Recommendation Deviation

**Issue:** COMPONENT-RENDERING-RESEARCH.md recommends migrating to `ngComponentOutlet`, but the design chooses to stay with `@switch`.

**Analysis:** The deviation is documented ("Reassess if panel count exceeds 15") and the reasoning is sound (output binding complexity, type safety). This is an acceptable deviation with documented justification.

**Severity:** None - properly documented deviation.

---

## Open Questions Assessment

The design lists 5 open questions. Evaluation:

| Question | Blocking? | Recommendation |
|----------|-----------|----------------|
| 1. Remove Dockview panel? | No | Implementation detail |
| 2. Agriculture domain adoption? | No | Out of scope for v2.0 |
| 3. Migrate to Signals? | No | Future consideration |
| 4. Minimum panel height (50px)? | No | Reasonable default |
| 5. Resize handle visibility (always vs hover)? | No | UX preference, not architectural |

**None of the open questions block implementation.**

---

## Rubric Assessment

The TRIAL004-RUBRIC.md is well-constructed:

- 7 categories covering all design decisions
- 100 points for required features, 10 optional
- Clear verification methods (code inspection vs. manual test)
- Appropriate passing thresholds (90+ for production ready)

**One observation:** Category 4 (Panel Resize) has 7 criteria totaling 14 points, which is appropriate for the new v2.0 feature.

---

## Amendments Needed

### Required: None

No logical errors or contradictions were found that must be addressed before implementation.

### Recommended (Non-Blocking):

1. **Add maxHeight consideration** - Document whether panels should have a maximum height constraint.

2. **Add touch event note** - Add a note in the "Open Questions" section about touch device support for resize.

3. **Fix document path references** - Update paths to be consistent.

---

## Overall Assessment

| Criterion | Rating |
|-----------|--------|
| Internal Consistency | Excellent |
| Research Alignment | Excellent |
| Logical Completeness | Good (minor gaps in accessibility) |
| Edge Case Coverage | Excellent |
| Angular Best Practices | Good |
| PrimeNG Integration | Excellent |
| Scalability | Good (threshold documented) |

---

## Final Recommendation

### **PROCEED**

The design is well-reasoned, internally consistent, and properly aligned with research findings. The 7 decisions form a coherent architecture that addresses all stated requirements:

1. Collapsible panels that free space
2. Drag-drop reordering via handle
3. Drag-to-resize panel height
4. Persistence of order, collapsed state, and heights
5. Easy panel addition (simple metadata constant)
6. Internal tabs/splits (optional PrimeNG Splitter)

The concerns raised are non-blocking enhancements that can be addressed post-implementation.

---

## Voting

### **YES** - The design is ready for implementation.

**Reasoning:**
- All 7 decisions are sound and well-documented
- No contradictions between decisions
- Research recommendations are followed (or deviations are justified)
- Edge cases from research are addressed
- Rubric provides clear success criteria
- Open questions are truly optional (none block implementation)

The design provides sufficient guidance for implementation to proceed.
