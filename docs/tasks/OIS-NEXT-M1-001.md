# Task: OIS-NEXT-M1-001 — Web Desktop Shell Foundation

| Field | Value |
|---|---|
| Milestone | M1 — Web Desktop Environment |
| Task | M1-001 |
| Status | Completed — Reviewed and Accepted (2026-12-11) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Approved OIS Next Architecture |

## 1. Goal

Replace the temporary M0 technical overview page with the first usable OIS Desktop Environment shell. The result must feel like one coherent application workspace, not a conventional website dashboard.

## 2. Scope

### In scope

- Desktop workspace occupying the available viewport.
- Persistent top system bar with OIS identity, current application context, theme control, and a restrained system/status area.
- Desktop shortcuts and a persistent bottom dock/taskbar.
- A small, explicit application registry with typed metadata and launch behavior.
- One real application: **System Status**, reusing the existing live API/database health client and health contracts.
- A lightweight **Settings** application for the existing Light/Dark theme preference.
- Centralized desktop state using the already selected Zustand client-state approach: open/close/focus active application windows and track the active application. Keep the state model extensible for the full Window Manager.
- A basic application window surface with title bar, app identity, focus treatment, and close action.
- Responsive behavior: desktop workspace on wide screens; simplified full-screen application navigation on narrow screens.
- Keyboard-accessible controls, visible focus states, semantic landmarks, and reduced-motion support.
- Preserve and reuse existing semantic design tokens and shared UI primitives.

### Explicitly out of scope

- Dragging or resizing windows.
- Minimize, maximize, restore, snapping, multi-window stacking, z-index algorithms, and advanced focus management.
- Authentication, user accounts, permissions, persistence of desktop layout, or backend changes.
- Chief AI, organization creation, process designer, runtime console, or any fake/demo application behavior.
- New backend endpoints or database schema changes.

These excluded Window Manager capabilities are reserved for the next M1 task.

## 3. Repository Context

- Frontend entry: `apps/web/src/App.tsx`
- Frontend bootstrap: `apps/web/src/main.tsx`
- Design tokens: `apps/web/src/index.css`
- Shared UI exports: `packages/ui/src/index.ts`
- Existing theme helpers and UI primitives live in `packages/ui`.
- Existing real health client: `apps/web/src/lib/healthClient.ts`
- Existing health contracts: `packages/contracts`
- Current app is an M0 technical overview page and must be transformed, not kept as a separate route/page.

## 4. Architecture Constraints

- Follow `docs/architecture/OIS-NEXT-ARCHITECTURE.md` and its UX Constitution.
- React + TypeScript + Vite; Tailwind CSS; Lucide icons; Zustand for centralized client state.
- Do not add another state-management library or a routing framework for this task.
- No backend or Prisma changes.
- Do not introduce vendor-specific runtime dependencies or Google/Firebase/Gemini coupling.
- Keep application metadata separate from application UI components.
- Do not implement window behavior inside individual applications.
- Do not show nonfunctional shortcuts as if they were available applications. Only register applications that have real working content.
- Preserve live health checks; do not replace them with hardcoded sample values.
- Keep current Light/Dark theme behavior and persisted preference.
- Keep the UI restrained, professional, spacious, and consistent with the approved teal/sage/charcoal design system. Avoid generic AI gradients, neon/glow, decorative AI graphics, and unnecessary cards.

## 5. Acceptance Criteria

1. The initial route opens directly into the OIS Desktop Shell.
2. The desktop has a clear workspace, top bar, desktop shortcut area, and persistent dock/taskbar.
3. Launching System Status opens its real health interface inside the desktop shell.
4. Closing the active application returns to the desktop without a page reload.
5. Settings opens inside the shell and changes the existing Light/Dark theme.
6. The application registry and desktop state are centralized and typed; UI components do not maintain independent window registries.
7. No unavailable or simulated OIS capability is presented as operational.
8. Existing API/database health requests still use the current contracts and endpoint implementation.
9. Narrow screens remain usable without drag/resize interactions.
10. Keyboard navigation, focus visibility, semantic controls, and reduced-motion preferences are respected.
11. Existing API behavior and database schema remain unchanged.
12. All work is limited to the M1-001 scope; no M1-002 window interactions are added.

## 6. Required Implementation Report

Return:
- Summary of the desktop shell and application registry.
- Exact files added/modified.
- State model and app lifecycle behavior.
- Confirmation that System Status uses the existing live health API.
- Responsive, accessibility, and theme behavior.
- Any deviations, blockers, or known limitations.
- Build/typecheck/lint outcomes from the available project environment (report actual outcomes only; do not claim checks that were not run).
- Confirmation that no backend, database, or out-of-scope Window Manager behavior was changed.


## 7. Completion Review

**Review status:** Accepted  
**Review date:** 2026-12-11  
**Reviewed commit:** `a22a6d68f5efd69c463642668680bf8e74072463`

### Review findings resolved

- Theme reset removes the explicit local preference and applies the resolved system preference without persisting it again.
- Desktop theme synchronization is non-persisting; explicit Light/Dark selection remains persistent.
- The persistent top bar exposes the compact shared ThemeSwitch, using the same centralized Zustand theme state as Settings.
- Theme controls provide accessible labels and responsive hit targets.

### Verified implementation boundaries

- No backend, database, Prisma, or API contract changes.
- No application registry or application lifecycle changes.
- No M1-002 Window Manager behavior introduced.
- The implementation report records successful build, typecheck, theme persistence verification, and live health checks.

**Decision:** M1-001 is complete and accepted. Proceed to M1-002.
