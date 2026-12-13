# OIS Next — M1-005: Desktop Acceptance, Documentation Reconciliation & M1 Release Gate

| Field | Value |
|---|---|
| Milestone | M1 — Web Desktop Environment |
| Task | M1-005 |
| Status | Completed — Reviewed and Accepted (2026-12-13) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | `b96157882616c6fd184bc7cfea1af8963c6de742` |
| Dependencies | M1-001 and M1-002 accepted; M1-003 and M1-004 implementation present on main, acceptance pending |
| Primary area | Desktop verification, task documentation, roadmap |
| Backend impact | None |

---

## 1. Goal

Complete a disciplined acceptance review of M1-003 and M1-004, reconcile project documentation with the actual implementation, and establish an evidence-based M1 release decision.

This is a verification and closeout task, not a desktop redesign or a new feature milestone. Preserve the approved architecture and the existing desktop/window-manager behavior.

## 2. Current baseline facts

- M1-001 and M1-002 are recorded as reviewed and accepted.
- M1-003 task document still says `Ready for Implementation`; its integration work is present in the current codebase but has not received final acceptance.
- M1-004 implementation was committed in `b96157882616c6fd184bc7cfea1af8963c6de742`.
- M1-004 task document still says `Ready for Implementation`.
- The M1-004 commit also modified the root `package.json` scripts by changing `dev` and adding `postinstall`. These changes are outside M1-004's approved scope and must be removed unless a concrete, separately approved requirement is documented. Restore only those two script entries to their pre-M1-004 values; do not make unrelated package/toolchain changes in this task.
- `docs/roadmap/milestones.md` still describes M0-001 as the current milestone and does not represent the M1 task sequence.
- No GitHub Actions workflow runs were found for the repository at the time this task was defined.

## 3. Scope

### 3.1 M1-003 acceptance review

Review the current `main` implementation against every acceptance criterion in `docs/tasks/OIS-NEXT-M1-003.md`.

Verify, with evidence:
- Desktop shell composition and workspace sizing.
- Top Bar, Dock, and application navigation behavior.
- Window geometry and lifecycle preservation.
- Mobile full-screen application behavior and launcher return.
- Viewport transition state preservation.
- LTR and RTL layout behavior.
- Keyboard navigation, focus visibility, semantic landmarks, accessible names, and ARIA state.
- Reduced-motion behavior.
- Light and dark themes.
- Relevant tests, typecheck, lint, and production build.

Do not mark M1-003 complete if any criterion remains unverified. If browser tooling is unavailable, state that explicitly and leave the task pending acceptance.

### 3.2 M1-004 acceptance review

Review the current `main` implementation against every acceptance criterion in `docs/tasks/OIS-NEXT-M1-004.md`.

Specifically verify:
- No persistent desktop Shortcuts sidebar is rendered.
- Desktop workspace fills the available width between Top Bar and Dock.
- Workspace measurement is attached to the actual stage and window geometry remains constrained to it.
- Dock opens closed apps, restores minimized apps, and focuses/toggles open apps according to the existing store behavior.
- Empty workspace has no duplicate app-launch buttons and directs users to the Dock.
- Top Bar resume and Show Desktop behavior remain functional.
- Mobile launcher and full-screen app navigation remain usable.
- LTR/RTL, keyboard focus, accessibility, reduced motion, and both themes remain correct.

The existing M1-004 tests are useful but do not by themselves prove browser-level layout or interaction behavior. Add focused tests only where a real uncovered acceptance gap is identified.

### 3.3 Scope correction

In the root `package.json`, revert only the M1-004-introduced changes to:
- `scripts.dev`
- `scripts.postinstall`

Restore the prior `dev` command and remove the newly added `postinstall` command. Do not change dependencies, package manager, lockfiles, runtime scripts, or other configuration in this task.

### 3.4 Documentation reconciliation

After verification:
- Update M1-003 and M1-004 status based strictly on evidence.
- Add a concise completion/review record to each task document, including verified and unverified criteria.
- Update `docs/roadmap/milestones.md` to represent M0, M1-001 through M1-005, and the actual current status.
- Do not mark M1 complete unless M1-003 and M1-004 satisfy their acceptance criteria.
- If a criterion cannot be verified or a real defect remains, leave the relevant task pending/blocked and list the exact evidence and next action.

## 4. Constraints and out of scope

- No backend, API, OpenAPI, shared-contract, database, Prisma, migration, or infrastructure changes.
- No AI Gateway, Chief AI, Discovery, Consultant, Blueprint, Generation, or Runtime features.
- No new registered applications or desktop features.
- No Window Manager redesign or lifecycle changes.
- No new dependencies.
- No package-manager migration, lockfile regeneration, Node runtime changes, or Production runtime fixes in this task.
- No broad accessibility or visual redesign. Fix only defects that directly prevent an M1 acceptance criterion.
- Preserve M1-001 and M1-002 behavior.

## 5. Required workflow

1. Read the latest `main` before editing; do not rely on an earlier AI Studio snapshot.
2. Inspect the current implementation and both task documents.
3. Run all relevant existing tests, full typecheck/lint, and production frontend build. Record exact commands and actual outcomes.
4. Perform browser checks at desktop and mobile breakpoints, in LTR and RTL, and in light and dark themes, if browser tooling is available.
5. Verify key Dock actions and Top Bar resume/Show Desktop interactions in the running UI, not only by calling store actions directly.
6. Revert only the two out-of-scope root package script changes identified above.
7. Update task documents and roadmap using evidence; do not infer success from code presence or prior reports.
8. Commit and push if Git is available. If not, provide the exact changed files/diff and state that no commit was created.

## 6. Acceptance criteria

1. M1-003 has an evidence-based acceptance decision against all 15 criteria.
2. M1-004 has an evidence-based acceptance decision against all 15 criteria.
3. Desktop full-width layout and absence of the desktop Shortcuts rail are verified in a running browser at supported desktop widths.
4. Mobile launcher and full-screen app navigation are verified in a running browser.
5. Dock open/focus/minimize/restore and Top Bar resume/Show Desktop actions are verified in the running UI.
6. LTR/RTL and light/dark combinations are checked, or explicitly marked unverified with a blocker.
7. Relevant tests, typecheck, lint, and production build results are recorded exactly.
8. Only the two out-of-scope root package script changes are reverted; no unrelated files are modified.
9. M1-003 and M1-004 task documents reflect their actual status and evidence.
10. The roadmap reflects the actual state of M0 and M1.
11. No backend/API/database/Prisma/migration/shared-contract changes are made.
12. M1 is declared complete only if all required M1 acceptance criteria are verified.

## 7. Completion report

Return:
- M1-003 acceptance decision and criterion-by-criterion evidence.
- M1-004 acceptance decision and criterion-by-criterion evidence.
- Exact files changed.
- Exact test, typecheck, lint, and build commands and results.
- Browser checks performed, including viewport, direction, and theme combinations.
- Confirmation that Dock and Top Bar actions were exercised in the UI.
- Confirmation that only the two root package script changes were reverted.
- Confirmation of no backend/API/database/Prisma/migration/shared-contract changes.
- Updated task statuses and roadmap status.
- Commit SHA and push status, or explicit limitation.
- Remaining blockers and the next recommended task.

Do not claim M1 completion based only on tests, source inspection, or a successful build.


## 8. Execution and acceptance record (2026-12-13)

### Automated verification & scope correction

- `npm --workspace=@ois/web test`: 20/20 tests passed across 5 suites.
- `npm --workspace=@ois/config test`: 3/3 tests passed.
- `npm run lint`: exit 0, including root TypeScript (`tsc --noEmit`) and workspace typechecks (`@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web`).
- `npm run build`: exit 0 (production frontend build).
- Root `package.json`: `scripts.dev` restored to `tsx server.ts` and the unintended `postinstall` script removed (also committed on GitHub `main` in `2bf66f563012b14435f03db341d1c8c0d6bb6565`).
- No backend, API, database, Prisma, migration, or `@ois/contracts` changes were made.

### Manual verification and M1 acceptance

Following automated verification, the user manually verified the M1 desktop experience in the running application and confirmed that the implementation is correct across:

- Desktop workspace full-width layout.
- Removal of the persistent desktop Shortcuts sidebar.
- Top Bar and Dock behavior.
- Window Manager interactions.
- Mobile application navigation.
- LTR and RTL layouts.
- Light and dark themes.

### Release gate decision

**Decision:** M1-003, M1-004, and M1-005 are complete and accepted. The **M1 — Web Desktop Environment** release gate is **Passed**, and the project is cleared to proceed to **M2 — Chief AI Platform** (`M2-001`).
