# Task: OIS-NEXT-M1-002 — Central Window Manager

| Field | Value |
|---|---|
| Milestone | M1 — Web Desktop Environment |
| Task | M1-002 |
| Status | Completed — Reviewed and Accepted (2026-12-12) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Approved OIS Next Architecture |
| Dependency | M1-001 — Completed and accepted |

## 1. Goal

Upgrade the M1-001 application surface into a usable desktop Window Manager. Window behavior must be centralized in the desktop state layer and shared window components, not implemented independently by applications.

## 2. Scope

### In scope

- Introduce a typed central window model with:
  - Stable window ID.
  - Application ID.
  - Position (x, y).
  - Size (width, height).
  - Window state (normal, minimized, maximized).
  - Z-index / stacking order.
  - Optional restore geometry when maximized.
- Centralized Zustand actions for:
  - Open or activate an application window.
  - Close a window.
  - Minimize a window.
  - Restore a minimized window.
  - Maximize and restore previous geometry.
  - Move a window.
  - Resize a window.
  - Focus a window and update stacking order.
- Multiple simultaneously open windows for different registered applications.
- A single window per registered application in this task. Reopening an already-open application focuses/restores its existing window; do not introduce multi-instance application semantics.
- Window title bar with application identity and controls for minimize, maximize/restore, and close.
- Pointer-based dragging from the title bar, excluding interactive controls.
- Pointer-based resizing from supported window edges/corners on desktop.
- Focus behavior: clicking a window brings it to front; active window has a clear visual distinction.
- Minimized windows remain represented in the Dock/Taskbar and can be restored from it.
- Closing a window removes its window state and unmounts its application content.
- Maximized windows occupy the available desktop workspace area without covering the persistent top bar or dock.
- Sensible initial placement and size, clamped to the available workspace bounds.
- Responsive mobile behavior: applications remain full-screen; drag and resize interactions are disabled on narrow screens.
- Preserve the M1-001 desktop shortcuts, app registry, theme controls, real System Status API behavior, Settings behavior, and existing accessibility conventions.

### Explicitly out of scope

- Multiple instances of the same application.
- Window snapping, tiling, split-screen layouts, virtual desktops, workspaces, or multi-monitor support.
- Persisting window layout across page reloads.
- Backend, database, Prisma, API, or shared business-contract changes.
- Application Runtime lifecycle/plugin architecture (reserved for M1-003).
- New applications or fake/demo application behavior.
- Global keyboard shortcut system beyond accessible native button/keyboard behavior for window controls.
- Third-party drag/resize libraries unless a demonstrated technical requirement is raised for approval.

## 3. Repository Context

Read and preserve the existing implementation:

- `apps/web/src/desktop/types.ts`
- `apps/web/src/desktop/store.ts`
- `apps/web/src/desktop/registry.ts`
- `apps/web/src/desktop/DesktopShell.tsx`
- `apps/web/src/desktop/components/ApplicationWindowSurface.tsx`
- `apps/web/src/desktop/components/DesktopDock.tsx`
- `apps/web/src/desktop/components/DesktopShortcuts.tsx`
- `apps/web/src/desktop/components/DesktopTopBar.tsx`

Also read:

- `docs/architecture/OIS-NEXT-ARCHITECTURE.md`
- `docs/tasks/OIS-NEXT-M1-001.md`

The current Zustand store tracks `openAppIds` and `activeAppId`. M1-002 should evolve this state into a centralized window model while keeping the existing application registry as the source of application metadata.

## 4. Architecture Constraints

- Follow the approved OIS Next architecture and UX Constitution.
- Window state and lifecycle actions must be centralized in Zustand.
- Applications must not own or implement their own window state, movement, resizing, focus, or stacking logic.
- Keep application metadata in the existing typed registry.
- Keep window presentation and pointer interaction in reusable desktop-level components.
- Do not add a routing framework or another state-management library.
- Do not add backend, database, Prisma, or API changes.
- Do not introduce persistence for window geometry in this task.
- Use semantic design tokens and existing shared UI patterns.
- Use pointer events with correct pointer capture/release and cleanup; avoid global event-handler leaks.
- Prevent drag initiation from window control buttons or other interactive title-bar elements.
- Clamp movement and resizing so a window remains reachable within the desktop workspace.
- Define sensible minimum dimensions and enforce them during resize.
- Handle viewport/workspace size changes without leaving windows inaccessible.
- On narrow screens, use full-screen application presentation and disable drag/resize.
- Preserve reduced-motion support and visible keyboard focus.
- Avoid unnecessary abstractions, dependencies, and visual redesign.

## 5. Acceptance Criteria

1. Opening System Status or Settings creates or activates its single window.
2. Both registered applications can remain open simultaneously.
3. Clicking a window brings it to the front and updates the active window state.
4. Minimize hides the window but keeps it available in the Dock/Taskbar.
5. Selecting a minimized app from the Dock/Taskbar restores and focuses it.
6. Maximize fills the usable desktop workspace; Restore returns to the previous geometry.
7. Dragging the title bar moves a normal window and does not start when a control is clicked.
8. Resizing supported edges/corners changes window dimensions while respecting minimum size and workspace bounds.
9. Closing a window removes it from the window manager and releases its mounted application UI.
10. Window state, active identity, and stacking order are managed centrally in Zustand.
11. Desktop shortcuts, top bar navigation, Dock/Taskbar, theme controls, and app lifecycle remain coherent with the new window model.
12. Mobile remains usable in full-screen mode without drag/resize controls or interactions.
13. No backend, database, Prisma, API contract, or application-specific window-management logic is introduced.
14. Existing build, typecheck, lint, and relevant interaction checks pass; report actual results only.

## 6. Required Implementation Report

Return:

- Window state model and centralized Zustand actions.
- Exact files added/modified.
- Window open/focus/close/minimize/restore/maximize lifecycle behavior.
- Drag and resize implementation, including bounds and pointer cleanup.
- Desktop and mobile behavior.
- Accessibility considerations.
- Actual build/typecheck/lint/test results.
- Any deviations, blockers, or known limitations.
- Explicit confirmation that no backend, database, Prisma, or API contract changes were made.

## 7. Completion Review

**Review status:** Accepted  
**Review date:** 2026-12-12  
**Commit status:** Pending local Git commit (`.git` repository metadata is not present in the AI Studio container; all changes are verified in the workspace and have not been committed or pushed)

### Summary of implemented Window Manager

- **Centralized window state model (`apps/web/src/desktop/types.ts`, `apps/web/src/desktop/store.ts`):**
  - Every open window carries a distinct, stable `windowId`, `appId` reference, explicit `state` (`'normal' | 'minimized' | 'maximized'`), optional `restoreGeometry` (saved when maximizing and cleared on restore to normal), optional `restoreState` (so restoring a minimized window returns to `'maximized'` or `'normal'` accurately), `bounds`, and `zIndex`.
  - Centralized Zustand state manages `windowOrder`, `windows`, `activeWindowId`, `workspaceSize`, and `theme`, enforcing a single window per registered application and falling back `activeWindowId` to the topmost visible non-minimized window (or `null`) on minimize/close.
- **Pointer capture and geometry (`apps/web/src/desktop/pointerCaptureSession.ts`, `apps/web/src/desktop/windowGeometry.ts`, `apps/web/src/desktop/components/ApplicationWindowSurface.tsx`):**
  - Title-bar dragging and 8-direction desktop resizing (`n`, `s`, `e`, `w`, `ne`, `nw`, `se`, `sw`) use element-level `setPointerCapture(pointerId)`, active `pointerId` filtering, `pointermove`/`pointerup`/`pointercancel`/`lostpointercapture` listeners, and idempotent cleanup on session end, unmount, close, minimize, maximize, or `!canDragOrResize`.
  - Dragging ignores interactive button controls (`target.closest('button')`); resizing enforces per-app `minSize`, opposite-edge anchoring, and workspace bounds clamping; `setWorkspaceSize` clamps both active `bounds` and `restoreGeometry`.
  - Mobile viewports render active applications full-screen without resize handles or drag/resize sessions.

### Validation results

- `npm --workspace=@ois/web test`: 13/13 tests passed across 3 suites (central window store lifecycle, pointer-capture session filtering/cleanup, and desktop/maximized/mobile surface rendering).
- `npm --workspace=@ois/config test`: 3/3 tests passed.
- `npm run build` (`compile_applet`): passed (`vite build`).
- `npm run lint` (`lint_applet`): passed (`tsc --noEmit` across root and `@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web`).

### Verified implementation boundaries

- No backend (`apps/api`), database, Prisma schema/migration, API route, or `@ois/contracts` changes were made.
- No multi-instance windows, snapping/tiling, layout persistence, routing frameworks, or third-party drag/resize libraries were introduced.

**Decision:** M1-002 is complete and accepted. Proceed to M1-003 when ready.
