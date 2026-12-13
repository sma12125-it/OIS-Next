# OIS Next — M1-003: Desktop Workspace UX Integration & Polish

| Field | Value |
|---|---|
| Milestone | M1 — Web Desktop Environment |
| Task | M1-003 |
| Status | Completed — Reviewed and Accepted (2026-12-13) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Approved OIS Next Architecture |
| Dependency | M1-001 and M1-002 — Completed and accepted |
| Implementation baseline | `0c53f678dc8aabbc14bff634f6544cbbe66d540d` |
| Primary area | `apps/web/src/desktop/` |
| Backend impact | None |

---

## 1. Goal

Complete the M1 desktop experience by integrating and polishing the existing Desktop Shell, Window Manager, Top Bar, Dock, Shortcuts, empty workspace, and responsive mobile application navigation into one coherent, accessible, RTL-ready workspace.

This is a focused UX integration task. It must improve the existing experience without redesigning the product architecture or adding new product capabilities.

## 2. Context

M1-001 established the Desktop Shell, app registry, shortcuts, Dock, System Status app, Settings app, theme handling, and responsive application navigation.

M1-002 established the centralized Zustand Window Manager, stable window IDs, window lifecycle, focus/stacking, maximize/restore geometry, pointer-capture drag/resize, and desktop/mobile window rendering.

M1-003 closes the remaining integration and quality gap between those foundations. The current GitHub `main` branch is the source of truth. Inspect the current implementation before changing it; do not assume earlier workspace state.

## 3. Scope

### 3.1 Desktop Shell composition

- Review the Top Bar, workspace stage, shortcuts rail, Dock, and empty/minimized state as one complete layout.
- Establish consistent spacing, alignment, surface hierarchy, borders, and responsive breakpoints using existing semantic design tokens.
- Ensure the workspace stage uses the available space between Top Bar and Dock and does not create accidental page-level overflow.
- Ensure windows remain constrained to the actual workspace stage and do not overlap the Top Bar or Dock.
- Keep the existing visual direction: calm, professional, minimal enterprise UI. Avoid generic AI styling, decorative gradients, glow, excessive cards, or unnecessary animation.

### 3.2 Application navigation consistency

- Make application launch, focus, restore-from-minimized, and active-state feedback consistent across Shortcuts, Dock, and Top Bar.
- Keep the current single-window-per-registered-app policy. Do not add multi-instance support.
- Ensure minimized, open, active, and closed states are visually distinguishable without relying on color alone.
- Ensure the Dock remains usable when the number of registered applications grows; use horizontal overflow/scroll behavior where needed instead of compressing labels or causing page overflow.
- Keep the existing Show Desktop behavior and ensure its resulting state is understandable and reversible through existing navigation.

### 3.3 Mobile experience

- Preserve the full-screen active-application model on mobile.
- Keep an always-accessible, compact way to switch between registered applications and return to the application launcher without introducing desktop window controls on mobile.
- Ensure the mobile navigation does not cover application content, create nested horizontal overflow, or make the active app difficult to leave.
- Verify viewport transitions between mobile and desktop do not lose or corrupt window state.

### 3.4 RTL, localization readiness, and accessibility

- Verify shell navigation and layout in both LTR and RTL direction using logical CSS properties/utilities where appropriate.
- Do not hardcode Persian copy throughout components; retain existing copy conventions and make layout direction independent from language.
- Preserve semantic landmarks, accessible names, visible focus indicators, keyboard operation, and accurate ARIA state.
- Ensure status is not communicated by color alone.
- Respect `prefers-reduced-motion`; avoid introducing nonessential motion.
- Maintain WCAG AA contrast using existing semantic tokens.

### 3.5 Tests and maintainability

- Add or update focused tests for shell/navigation integration and responsive behavior.
- Cover app launch/focus/restore behavior from navigation surfaces, minimized/active/closed indicators, mobile navigation availability, and RTL-safe structural behavior where testable.
- Reuse existing components and store selectors/actions. Do not duplicate window state or add a second navigation state model.
- Keep components focused and avoid unnecessary abstractions.

## 4. Files and likely change areas

Inspect first; modify only what is needed.

- `apps/web/src/desktop/DesktopShell.tsx`
- `apps/web/src/desktop/components/DesktopTopBar.tsx`
- `apps/web/src/desktop/components/DesktopDock.tsx`
- `apps/web/src/desktop/components/DesktopShortcuts.tsx`
- `apps/web/src/desktop/components/ApplicationWindowSurface.tsx` (only if integration defects are found; do not rewrite M1-002 behavior)
- `apps/web/src/desktop/store.ts` (only if a concrete integration defect requires a minimal correction)
- relevant desktop styles / global direction handling
- focused desktop tests and relevant package scripts
- this task document, updated at completion

Do not modify unrelated application internals.

## 5. Constraints and out of scope

- No backend, API, OpenAPI, shared-contract, database, Prisma, migration, or infrastructure changes.
- No authentication or authorization implementation.
- No Chief AI, AI Gateway, Discovery, Consultant, Blueprint, Generation, or Runtime features.
- No new registered applications.
- No multi-instance windows, window snapping/tiling, workspace persistence, desktop personalization, or configurable layouts.
- No new state-management library, UI framework, drag/resize library, or dependency unless an unavoidable issue is documented and explicitly justified.
- Do not replace or redesign the centralized Window Manager from M1-002.
- Do not introduce fake functionality, placeholder AI, or decorative controls that do not perform a real action.
- Preserve theme behavior and all M1-001/M1-002 functionality.

## 6. Acceptance criteria

1. Desktop Shell has a coherent, balanced layout across supported desktop viewport sizes.
2. Top Bar, workspace stage, shortcuts rail, and Dock do not overlap or cause unintended page-level scrolling.
3. Windows remain within the workspace stage and preserve existing M1-002 geometry/lifecycle behavior.
4. Dock, Shortcuts, and Top Bar provide consistent launch/focus/restore behavior.
5. Active, open, minimized, and closed states are distinguishable and accessible.
6. Dock remains usable at narrow widths and with the current registered app set without compressing controls or overflowing the page.
7. Mobile users can switch applications and return to the launcher while the active application remains full-screen and has no desktop drag/resize controls.
8. Switching between mobile and desktop viewport modes preserves open windows and their state.
9. Shell layout and navigation work in both LTR and RTL directions without reversed or misplaced controls.
10. Keyboard navigation, visible focus, semantic landmarks, accessible labels, and ARIA states remain correct.
11. Reduced-motion preference is respected and no unnecessary animation is introduced.
12. Existing light and dark themes remain correct using semantic tokens.
13. Focused tests cover the important navigation and responsive integration behaviors.
14. All relevant workspace tests, typecheck, lint, and production build pass.
15. No backend, API, database, Prisma, migration, or shared-contract files are changed.

## 7. Required implementation workflow

1. Read the current `main` branch and inspect the existing shell/navigation implementation.
2. Identify concrete UX/integration defects before editing; do not make speculative changes.
3. Implement the smallest complete solution within this task's scope.
4. Add/update tests for changed behavior.
5. Run the relevant tests, full typecheck/lint, and production build. Report exact commands and actual outcomes.
6. Manually inspect desktop and mobile layouts, including LTR and RTL, light and dark themes, and at least one viewport transition.
7. Update this document's status to Completed only if every acceptance criterion is met. Otherwise leave it Ready for Implementation or mark it Blocked with exact reasons.
8. Commit and push if the environment supports Git. If not, report that limitation explicitly and do not claim the changes are on GitHub.

## 8. Completion report

Return:

- Summary of UX/integration changes.
- Exact files added/modified.
- Acceptance criteria verified, including any not verified.
- Test/build/typecheck/lint commands and actual results.
- Manual viewport/theme/direction checks performed.
- Explicit confirmation of no backend/API/database/Prisma/shared-contract changes.
- Commit SHA and push status, or a clear statement that no commit was created.
- Known limitations, if any.

Do not claim completion based only on a successful build.

## 9. Execution and acceptance record (2026-12-13)

### Automated verification

- `npm --workspace=@ois/web test`: 20/20 tests passed across 5 suites.
- `npm --workspace=@ois/config test`: 3/3 tests passed.
- `npm run lint`: exit 0 (root `tsc --noEmit` and typechecks across `@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web`).
- `npm run build`: exit 0 (Vite production build).

### Manual verification and acceptance

The user manually verified the M1 desktop experience in the running application and confirmed that the implementation is correct across:

- Desktop workspace full-width layout.
- Removal of the persistent desktop Shortcuts sidebar.
- Top Bar and Dock behavior (launch, focus, minimize, restore, Show Desktop).
- Window Manager interactions (open, close, minimize, maximize, restore, drag, resize, z-order).
- Mobile application navigation (full-screen active app and launcher return).
- LTR and RTL layouts.
- Light and dark themes.

### Boundaries confirmed

- No backend, API, OpenAPI, shared-contract, database, Prisma, migration, or infrastructure changes were introduced.

**Decision:** M1-003 is complete and accepted.
