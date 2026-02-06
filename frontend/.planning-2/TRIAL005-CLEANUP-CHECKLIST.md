# Trial 005 Cleanup Checklist

## Overview

This document lists all stale references to Dockview and GoldenLayout that need to be cleaned up. Trial 004 replaced both libraries with a pure CDK drag-drop implementation, but references remain in comments, templates, SCSS, and documentation.

---

## 1. automobile-discover.component.ts

| Line | Type | Content | Action |
|------|------|---------|--------|
| 56 | Comment | `- No GoldenLayout in outer container (replaced with flexbox)` | Remove or rephrase - this is design rationale, not needed in production code |

**Notes**: The component itself is clean. The TypeScript code has minimal GoldenLayout references.

---

## 2. automobile-discover.component.html

| Line | Type | Content | Action |
|------|------|---------|--------|
| 19 | Comment | `<!-- GoldenLayout Container -->` | Remove - container is now CDK-based |
| 20 | Template | `<div #goldenLayoutContainer class="golden-layout-container">` | Remove - this entire block (lines 20-90) appears to be dead code |
| 21 | Comment | `<!-- Angular components will be rendered here by GoldenLayout -->` | Remove |
| 23 | Comment | `<!-- Query Control - rendered inside GoldenLayout panels -->` | Remove |
| 50-58 | Template | `<ng-template #dockviewStatisticsTemplate>` with `<app-dockview-statistics-panel>` | Remove - Dockview component not used in Trial 004 |

**CRITICAL**: Lines 19-90 in the HTML appear to be **dead code** - the actual rendering uses the inline template in the component's `template:` property (lines 65-202 in .ts file). The HTML file is a vestigial artifact.

---

## 3. automobile-discover.component.scss

| Line | Type | Content | Action |
|------|------|---------|--------|
| 34 | Comment | `// GoldenLayout container - takes remaining space` | Remove |
| 35-42 | CSS | `.golden-layout-container { ... }` | Remove - unused class |
| 45 | Comment | `// GoldenLayout panel wrapper styles` | Remove |
| 46-69 | CSS | `.gl-panel-wrapper { ... }` with nested `.gl-*` classes | Remove - all GoldenLayout panel styles unused |
| 71 | Comment | `// GoldenLayout theme overrides for dark mode` | Remove |
| 72 | Comment | `// Uses ORANGE accent color to distinguish from Dockview's BLUE tabs` | Remove |
| 73-264 | CSS | All `::ng-deep { .lm_* }` styles | Remove - GoldenLayout theme overrides |
| 304-306 | CSS | `.golden-layout-container` in responsive section | Remove |

**Summary**: Lines 34-264 and 304-306 are all dead GoldenLayout/Dockview styles (~230 lines to remove).

---

## 4. automobile-discover/README.md

| Section | Content | Action |
|---------|---------|--------|
| Title description | "uses **GoldenLayout 2.x** to provide a flexible..." | Rewrite entire document |
| "How GoldenLayout Arranges Items" | ASCII art and explanation | Replace with CDK drag-drop description |
| Panel table | "Dockview Statistics" row | Remove |
| "Dragging and Dropping Panels" | GoldenLayout-specific instructions | Replace with CDK drag-drop instructions |
| "Resizing Panels" | Splitter instructions | Update for resize handle approach |
| "Working with Stacked (Tabbed) Panels" | Tab instructions | Remove - no tabs in Trial 004 |
| "Panel Header Controls" | Maximize/close button descriptions | Update - only collapse/expand/pop-out |
| "Technical Implementation" | Component architecture diagram with GoldenLayout | Update to show CDK-based architecture |
| "Key Files" table | Lists `golden-layout.service.ts` | Remove that row |
| "Adding a New Panel" | GoldenLayout-specific instructions | Replace with Trial 004 approach |
| "Layout Configuration Structure" | GoldenLayout config example | Replace or remove |
| "Troubleshooting" | localStorage key mentions `goldenLayoutConfig` | Update troubleshooting steps |

**Action**: Complete rewrite of README.md to reflect Trial 004 architecture.

---

## 5. UserPreferencesService (user-preferences.service.ts)

| Line | Type | Content | Action |
|------|------|---------|--------|
| 680-682 | Comment | `// GoldenLayout Configuration Methods` section header | Consider removing or renaming |
| 683-772 | Code | `saveGoldenLayoutConfig()`, `loadGoldenLayoutConfig()`, `clearGoldenLayoutConfig()` methods | Keep or deprecate - these may still be useful for future layout persistence, but rename if keeping |

**Decision Required**: These methods provide general layout config persistence. Options:
1. **Remove entirely** if not planning to restore complex layouts
2. **Keep but rename** to `saveLayoutConfig()`, `loadLayoutConfig()`, etc. (remove "GoldenLayout" branding)

---

## 6. Files to Audit (Secondary Priority)

These files were found in the grep results but are framework-level or may be used elsewhere:

| File | Status | Notes |
|------|--------|-------|
| `framework/components/golden-layout-host/golden-layout-host.component.ts` | **Review** | Entire component may be dead code |
| `framework/services/golden-layout.service.ts` | **Review** | May be dead code |
| `framework/services/index.ts` | **Review** | Check for exports of GoldenLayout service |
| `framework/components/dockview-statistics-panel/` | **Review** | Entire component folder may be dead code |
| `framework/components/base-chart/base-chart.component.ts` | **Check** | Look for GoldenLayout-specific code |
| `framework/components/README.md` | **Review** | May mention GoldenLayout/Dockview |
| `app/features/popout/popout.routes.ts` | **Check** | May have GoldenLayout references |

---

## Summary

### High Priority (automobile-discover folder)
- **automobile-discover.component.html**: Remove dead code block (lines 19-90)
- **automobile-discover.component.scss**: Remove ~230 lines of unused GoldenLayout/Dockview styles
- **README.md**: Complete rewrite

### Medium Priority
- **automobile-discover.component.ts**: Remove 1 design rationale comment
- **user-preferences.service.ts**: Rename or remove GoldenLayout methods

### Low Priority (framework-level audit)
- Review `golden-layout-host` component for removal
- Review `golden-layout.service.ts` for removal
- Review `dockview-statistics-panel` component for removal

---

## Estimated Cleanup Effort

| Task | Lines Affected | Effort |
|------|----------------|--------|
| Remove HTML dead code | ~70 lines | Low |
| Remove SCSS dead styles | ~230 lines | Low |
| Rewrite README.md | ~180 lines | Medium |
| Rename/remove service methods | ~90 lines | Low |
| Framework component audit | TBD | Medium |

**Total**: ~570 lines of cleanup in primary files, plus framework audit.
