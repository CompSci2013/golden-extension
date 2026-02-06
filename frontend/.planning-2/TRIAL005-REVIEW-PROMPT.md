# Trial 005 Review Prompt

## Context

Trial 004 successfully implemented a CDK drag-drop reorderable resizable panel system. The site functionality is nearly perfect. However, there are cleanup and architecture concerns to address.

**Branch:** Create `layout/trial005` from `layout/trial004`

---

## Review Objectives

### 1. Naming & Comment Audit (Cleanup)

**Problem:** Stale references to Dockview and GoldenLayout remain in comments, templates, and SCSS despite neither library being used in Trial 004.

**Task:** Audit and clean up:
- Comments mentioning Dockview or GoldenLayout
- CSS class names referencing these libraries (e.g., `.golden-layout-container`, `.gl-*`)
- Template artifacts (e.g., `#goldenLayoutContainer`)
- README documentation describing old architecture
- Any imports or dead code paths

**Files to audit:**
- `automobile-discover.component.ts` - comments
- `automobile-discover.component.scss` - class names and comments
- `automobile-discover.component.html` - template references
- `automobile-discover/README.md` - documentation
- Any framework components with stale comments

---

### 2. URL-First Architecture Audit (Primary Concern)

**Reference Specification:** `~/projects/librarian/designs/url-first/STATE-MANAGEMENT-SPECIFICATION.md`

**Task:** Audit the Trial 005 implementation against the URL-First specification:

1. **Single Source of Truth** - Is the URL the authoritative state for filters, pagination, and view configuration?

2. **State Flow Direction** - Does state flow URL → Services → Components (not the reverse)?

3. **Navigation Consistency** - Do back/forward buttons restore complete application state?

4. **Deep Linking** - Can any view state be bookmarked and shared?

5. **Service Boundaries** - Are services stateless readers of URL state, or do they maintain independent state?

**Document findings as:**
- ✅ Compliant
- ⚠️ Partial compliance (with explanation)
- ❌ Non-compliant (with remediation suggestion)

---

### 3. Boilerplate Reduction Analysis (Secondary Concern)

**Context:** The PanelRegistryService pattern was proposed to reduce boilerplate but was "voted against" in the Trial 004 design review because:
- It added abstraction without rendering benefit at 6-panel scale
- Output bindings couldn't be expressed in the registry pattern
- Simple metadata constants were preferred

**Task:** Revisit the panel addition workflow and identify:

1. **Current Pain Points** - What boilerplate is required to add a new panel today?
   - Panel metadata in `automobile-panel-definitions.ts`
   - `@case` block in template
   - Component import
   - Default panel order update
   - UserPreferencesService defaults?

2. **Scaling Threshold** - At what panel count does the current approach become unwieldy?
   - The design specified "reassess at 15 panels"
   - Is this threshold still appropriate?

3. **Alternative Patterns** - Without reintroducing a registry, are there patterns that reduce boilerplate while maintaining:
   - Type safety
   - Explicit output bindings
   - IDE support (go-to-definition, refactoring)

**Constraints:**
- Must not sacrifice URL-First compliance
- Must not require dynamic component loading for basic panels
- Should work with Angular 17 control flow syntax

---

## Deliverables

1. **TRIAL005-CLEANUP-CHECKLIST.md** - List of naming/comment changes needed
2. **TRIAL005-URL-AUDIT.md** - URL-First compliance audit results
3. **TRIAL005-BOILERPLATE-ANALYSIS.md** - Panel addition workflow analysis

---

## Success Criteria

- No references to Dockview or GoldenLayout in active code paths
- URL-First compliance documented with evidence
- Clear recommendation on boilerplate reduction (implement, defer, or document as acceptable)
