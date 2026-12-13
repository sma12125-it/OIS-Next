# OIS Next Roadmap

## Current Status

**Current milestone: M1 — Web Desktop Environment (acceptance and release gate).**

The roadmap reflects the latest reviewed GitHub `main` state. Implementation presence and formal acceptance are tracked separately.

## M0 — Foundation

- **M0-001 — Repository Bootstrap & Runtime Skeleton:** Implemented and previously reviewed as the foundation baseline.
  - npm workspaces, shared Zod contracts, Express API, React/Vite entry, PostgreSQL + Prisma readiness, Docker local database, health endpoints, and architecture documentation.
  - Production runtime/toolchain hardening remains a separate follow-up; it is not a reason to reopen the approved architecture baseline.

## M1 — Web Desktop Environment

| Task | Title | Current status |
|---|---|---|
| M1-001 | Desktop Shell Foundation | Completed — Reviewed and Accepted |
| M1-002 | Central Window Manager | Completed — Reviewed and Accepted |
| M1-003 | Desktop Workspace UX Integration & Polish | Pending acceptance — automated checks reported passing; browser verification blocked |
| M1-004 | Full-Width Desktop Workspace & Navigation Simplification | Implementation committed; automated checks reported passing; browser verification blocked |
| M1-005 | Desktop Acceptance, Documentation Reconciliation & M1 Release Gate | Executed — automated checks reported passing; browser acceptance blocked |

### M1 Release Gate

M1 remains Pending. The 2026-12-13 Google AI Studio execution report records 20/20 web tests, 3/3 config tests, lint/typecheck exit 0, and production build exit 0. Live browser checks were not run because browser binaries were unavailable. Desktop/mobile behavior, Dock and Top Bar interactions, LTR/RTL, light/dark, keyboard/accessibility, pointer interactions, and reduced-motion behavior therefore remain unverified. M1-003 and M1-004 must not be accepted until those checks are completed.

## Future Milestones

- **M2 — Chief AI Platform:** AI Gateway abstraction, provider adapter boundary, conversation/context foundation, streaming, and Chief AI application shell.
- **M3 — Discovery & Business Goal:** Structured goal intake, discovery workflow, and validated organization context.
- **M4 — Consultation & Blueprint:** Specialist consultation and structured, reviewable Organization Blueprint.
- **M5 — Organization Generation:** Human-approved generation of organization structures and initial operating artifacts.
- **M6 — Productization:** Security, governance, deployment, operational readiness, and product-level hardening.

## Architecture Guardrails

- Preserve the approved Modular Monolith and vendor-independent AI Gateway direction.
- Do not introduce microservices, Kubernetes, Redis, Kafka, or a plugin platform without a demonstrated requirement and an approved decision.
- Keep human approval explicit for consequential organization changes.
- Treat GitHub `main` as the source of truth; task reports and local snapshots do not establish repository state.
