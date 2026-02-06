# Design Review Request: Trial 004 Reorderable Resizable Collapsible Panel System (v2.0)

## Objective

Perform a **design-only review** of the Trial 004 v2.0 architecture documents. This is a theoretical/architectural review - do NOT examine implementation code. The implementation has not yet started.

## Documents to Review

Read ALL documents in this directory:
- `~/projects/golden-extension/frontend/.planning-2/`

Specifically:
1. **Research Documents** (foundational knowledge):
   - CDK-DRAG-DROP-RESEARCH.md
   - COMPONENT-RENDERING-RESEARCH.md
   - PANEL-REGISTRY-RESEARCH.md
   - PREFERENCE-PERSISTENCE-RESEARCH.md
   - PRIMENG-SPLITTER-RESEARCH.md *(new in v2.0)*

2. **Design Documents** (proposed architecture):
   - TRIAL004-DESIGN.md (v2.0 - includes 7 decisions)
   - TRIAL004-RUBRIC.md (v2.0 - includes resize criteria)

## Key Changes from v1.0

Version 2.0 adds:
- **Requirement #3**: Drag-to-resize panel height (users grab panel edge to adjust height)
- **Decision 3**: Custom resize handles on CollapsiblePanelWrapper
- **Decision 4**: PrimeNG Splitter used inside panels for internal splits (not as outer container)
- **New persistence**: Panel heights in addition to order and collapsed state
- **New research**: PRIMENG-SPLITTER-RESEARCH.md evaluating PrimeNG's applicability

## Review Criteria

Evaluate the design documents ONLY against:

1. **Internal Consistency**: Do the 7 decisions in TRIAL004-DESIGN.md align with each other? Are there contradictions?

2. **Research Alignment**: Does the design follow research recommendations? Where it deviates, is the reasoning sound and documented?

3. **Logical Completeness**: Are there gaps in the design? Missing error handling? Undefined behaviors?

4. **Edge Cases**: Does the design address edge cases identified in research (infinite loops, new panel handling, resize constraints, etc.)?

5. **Angular Best Practices**: Do the proposed patterns align with Angular 17 idioms?

6. **PrimeNG Integration**: Is the decision to use Splitter inside panels (not outside) well-justified? Are there better alternatives?

7. **Scalability**: Is the "reassess at 15 panels" threshold reasonable? Is there a migration path?

## What NOT To Do

- Do NOT read implementation files (*.component.ts, *.service.ts)
- Do NOT flag "X is not implemented" - implementation hasn't started
- Do NOT compare design to current code state
- Do NOT use the Explore agent to search the codebase

## Output Format

Provide a structured review with:

### For Each Design Decision (1-7):
- **SOUND**: Decision is well-reasoned
- **CONCERN**: Needs clarification but not blocking
- **FLAW**: Logical error or contradiction that must be addressed

### Overall Assessment:
- List of design amendments needed (if any)
- Final recommendation: PROCEED / AMEND / REJECT

### Voting:
End with a clear YES/NO vote on whether the design is ready for implementation, with reasoning based solely on the documents reviewed.

## Output Document

Write your review to:
`~/projects/golden-extension/frontend/.planning-2/TRIAL004-DESIGN-REVIEW.md`
