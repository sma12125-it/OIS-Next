# OIS Next — M1-004: Full-Width Desktop Workspace & Navigation Simplification

| Field | Value |
|---|---|
| Milestone | M1 — Web Desktop Environment |
| Task | M1-004 |
| Status | Completed — Reviewed and Accepted (2026-12-13) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Current `main` at task creation |
| Dependency | M1-001 and M1-002 completed; M1-003 implementation present on main, final visual acceptance tracked separately |
| Primary area | `apps/web/src/desktop/` |
| Backend impact | None |

---

## 1. Goal

Simplify the desktop navigation and give the desktop workspace the full available horizontal area by removing the persistent desktop Shortcuts side rail. The bottom Application Dock becomes the single persistent desktop app-launch/navigation surface.

This is a focused layout and UX refinement. Preserve the existing centralized Window Manager, application lifecycle, responsive mobile launcher, Top Bar, and Dock behavior.

## 2. Context and rationale

The desktop currently presents both a persistent Shortcuts rail and an Application Dock. These duplicate application-launch entry points and the rail consumes valuable horizontal workspace space.

The intended desktop composition is:
- Top Bar at the top.
- One full-width desktop workspace/stage in the center.
- Application Dock at the bottom.
- No persistent desktop Shortcuts sidebar.

The mobile application launcher remains available and must not be removed.

## 3. Scope

### 3.1 Remove desktop Shortcuts rail

- Remove the desktop-only `aside` containing `DesktopShortcuts variant="rail"` from `DesktopShell`.
- Remove the now-unused rail-only import/props/variant/styles if doing so is safe and does not affect the mobile launcher.
- Keep the mobile full-screen launcher using the existing application list.
- Do not replace the sidebar with another permanent navigation rail or left-side menu.

### 3.2 Full-width workspace

- Make the desktop stage use the full available width between the Top Bar and Dock.
- Remove the desktop row layout and reserved sidebar width/gap.
- Remove unnecessary `max-w-7xl` constraints from the main desktop workspace container where they prevent the workspace from filling the viewport.
- Preserve the Top Bar and Dock visual alignment; they may retain their own content-width treatment only if it does not constrain the actual workspace stage.
- Ensure window geometry continues to be measured against the actual stage and windows remain constrained to it.
- Preserve the existing window manager behavior for focus, z-order, minimize, maximize, restore, drag, resize, and close.

### 3.3 Dock as the single persistent desktop app navigation

- Keep the bottom Dock visible and usable on desktop.
- Verify clicking a closed app opens it, clicking a minimized app restores it, and clicking an open app focuses/toggles it according to the existing store behavior.
- Preserve active/open/minimized/closed visual and accessible states.
- Keep horizontal overflow handling for narrow widths; do not compress app labels or cause page-level horizontal overflow.
- Do not add a second app-navigation state model.

### 3.4 Empty workspace state

- Remove duplicate desktop app-launch buttons from the empty workspace if they duplicate the Dock.
- Update empty/minimized-state copy so it clearly tells users to launch or restore applications from the Dock.
- Keep the empty state visually balanced within the full-width stage.
- Ensure minimized windows remain recoverable from the Dock and Top Bar resume action.

### 3.5 Responsive and accessibility behavior

- Keep mobile behavior unchanged: full-screen active app, mobile launcher, and accessible way to return to it.
- Verify switching between mobile and desktop viewport modes preserves all window state.
- Preserve LTR and RTL correctness, keyboard navigation, visible focus, semantic landmarks, accessible names, and reduced-motion behavior.
- Preserve light and dark themes using semantic tokens.

## 4. Likely files

Inspect current `main` before editing. Likely changes:
- `apps/web/src/desktop/DesktopShell.tsx`
- `apps/web/src/desktop/components/DesktopShortcuts.tsx` (only if needed to clean up unused rail variant; keep launcher)
- `apps/web/src/desktop/components/DesktopDock.tsx` (only if a concrete integration defect is found)
- `apps/web/src/desktop/windowManager.test.ts` and/or focused shell tests
- this task document, updated at completion

Do not modify unrelated files.

## 5. Out of scope and constraints

- No backend, API, OpenAPI, contracts, database, Prisma, migration, or infrastructure changes.
- No new applications or desktop features.
- No changes to the centralized Window Manager model or lifecycle semantics.
- No window snapping, tiling, multi-instance support, persistence, or configurable layouts.
- No new dependencies.
- Do not remove the mobile launcher.
- Do not introduce fake functionality or decorative controls.
- Preserve existing M1-001, M1-002, and M1-003 functionality.

## 6. Acceptance criteria

1. No persistent Shortcuts sidebar/rail is rendered at desktop breakpoints.
2. Desktop workspace/stage occupies the full available width between Top Bar and Dock.
3. Desktop layout has no reserved left/right rail space or unintended page-level horizontal scrolling.
4. Window stage measurement and all existing window bounds/lifecycle behavior remain correct after the layout change.
5. Dock is the single persistent desktop app-launch/navigation surface.
6. Dock opens closed apps, restores minimized apps, and focuses/toggles open apps according to existing behavior.
7. Active/open/minimized/closed states remain distinguishable and accessible.
8. Empty workspace copy directs users to the Dock; duplicate desktop launch buttons are removed.
9. Top Bar resume and Show Desktop behavior remain functional.
10. Mobile launcher and full-screen app navigation remain unchanged and usable.
11. Viewport transitions preserve windows and geometry/state.
12. LTR/RTL, keyboard focus, semantic accessibility, reduced motion, and light/dark themes remain correct.
13. Focused tests cover the changed shell composition and Dock navigation states.
14. Relevant tests, typecheck, lint, and production build pass.
15. No backend/API/database/Prisma/migration/shared-contract changes are made.

## 7. Required workflow

1. Read the latest `main` and inspect the current implementation before editing.
2. Make the smallest complete change within this task.
3. Add/update tests for desktop rail removal, full-width stage composition, Dock navigation, and mobile launcher preservation.
4. Run relevant tests, typecheck, lint, and production build; report exact commands and results.
5. Manually inspect desktop and mobile layouts in LTR/RTL and light/dark themes if browser tooling is available. If not available, state that clearly and do not claim manual verification.
6. Update this task status only after implementation and verification.
7. Commit and push if supported; otherwise provide the exact changed files/diff and state that no commit was created.

## 8. Completion report

Return:
- Summary of the desktop layout/navigation change.
- Exact files changed.
- Confirmation the desktop Shortcuts rail is removed and the stage is full-width.
- Confirmation the mobile launcher is preserved.
- Dock behavior and accessibility verification.
- Test/build/typecheck/lint commands and actual results.
- Manual visual checks performed or explicitly not performed.
- Confirmation of no backend/API/database/Prisma/migration/shared-contract changes.
- Commit SHA and push status, or explicit limitation.
- Known limitations.


## 9. Execution and acceptance record (2026-12-13)

### Automated verification

- `npm --workspace=@ois/web test`: 20/20 tests passed across 5 suites.
- `npm --workspace=@ois/config test`: 3/3 tests passed.
- `npm run lint`: exit 0 (root `tsc --noEmit` and typechecks across `@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web`).
- `npm run build`: exit 0 (Vite production build).

### Manual verification and acceptance

The user manually verified the M1 desktop experience in the running application and confirmed that the implementation is correct across:

- Desktop workspace full-width layout.
- Removal of the persistent desktop Shortcuts sidebar (with Bottom Application Dock as the single persistent desktop navigation surface).
- Top Bar and Dock behavior.
- Window Manager interactions.
- Mobile application navigation (mobile launcher preserved).
- LTR and RTL layouts.
- Light and dark themes.

### Boundaries confirmed

- No backend, API, OpenAPI, shared-contract, database, Prisma, migration, or infrastructure changes were introduced.

**Decision:** M1-004 is complete and accepted.
