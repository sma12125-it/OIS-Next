# OIS Next Roadmap

## Current Status

**Current milestone: M2 — Chief AI Platform (Gateway and Core Chief AI Platform implemented; pending live DB/browser verification and formal acceptance review).**

The roadmap reflects the latest reviewed state. Implementation presence and formal acceptance are tracked separately.

## M0 — Foundation (Completed)

- **M0-001 — Repository Bootstrap & Runtime Skeleton:** Completed — Reviewed and Accepted.
  - npm workspaces, shared Zod contracts, Express API, React/Vite entry, PostgreSQL + Prisma readiness, Docker local database, health endpoints, and architecture documentation.
  - Production runtime/toolchain hardening remains a separate follow-up; it is not a reason to reopen the approved architecture baseline.

## M1 — Web Desktop Environment (Completed)

| Task | Title | Current status |
|---|---|---|
| M1-001 | Desktop Shell Foundation | Completed — Reviewed and Accepted |
| M1-002 | Central Window Manager | Completed — Reviewed and Accepted |
| M1-003 | Desktop Workspace UX Integration & Polish | Completed — Reviewed and Accepted (2026-12-13) |
| M1-004 | Full-Width Desktop Workspace & Navigation Simplification | Completed — Reviewed and Accepted (2026-12-13) |
| M1-005 | Desktop Acceptance, Documentation Reconciliation & M1 Release Gate | Completed — Reviewed and Accepted (2026-12-13) |

### M1 Release Gate

M1 is **Completed and Accepted**. Automated verification passed (`npm --workspace=@ois/web test`: 20/20 across 5 suites; `npm --workspace=@ois/config test`: 3/3; `npm run lint`: exit 0; `npm run build`: exit 0), out-of-scope root `package.json` script edits (`dev` and `postinstall`) were reverted, and the user manually verified the running application across full-width desktop layout, removal of the persistent desktop Shortcuts sidebar, Top Bar and Dock behavior, Window Manager interactions, mobile application navigation, LTR/RTL layouts, and light/dark themes.

## M2 — Chief AI Platform (Current)

| Task | Title | Current status |
|---|---|---|
| M2-001 | Vendor-Independent AI Gateway Foundation | Implemented — Automated Verification Passed; Pending Acceptance Review (`docs/tasks/OIS-NEXT-M2-001.md`) |
| M2 — Chief AI Platform | Core Chief AI Platform, Bilingual `en`/`fa` RTL Localization, & Encrypted AI Provider Settings | Implemented — Automated Verification Passed; Pending Live DB/Provider/Browser Verification & Acceptance Review (`docs/tasks/OIS-NEXT-M2-CHIEF-AI.md`) |

Core M2 scope is implemented across shared contracts, PostgreSQL/Prisma schema and migrations, OpenAI-compatible/Ollama/Gemini adapters, `/api/v1/chief-ai` REST + SSE routes, AES-256-GCM encrypted `/api/v1/settings/ai-providers` management with dynamic runtime switching, complete English (`en`) / Persian (`fa`) RTL localization, and the integrated Chief AI and Settings desktop applications (see `docs/guides/LOCALIZATION-AND-AI-PROVIDERS.md`). Milestone M2 remains **Current** until live PostgreSQL migration/execution, live provider/browser verification, and formal acceptance review are completed, after which **M3 — Discovery & Business Goal** is the next major capability.

## Future Milestones

- **M3 — Discovery & Business Goal:** Structured goal intake, discovery workflow, and validated organization context.
- **M4 — Consultation & Blueprint:** Specialist consultation and structured, reviewable Organization Blueprint.
- **M5 — Organization Generation:** Human-approved generation of organization structures and initial operating artifacts.
- **M6 — Productization:** Security, governance, deployment, operational readiness, and product-level hardening.

## Architecture Guardrails

- Preserve the approved Modular Monolith and vendor-independent AI Gateway direction.
- Do not introduce microservices, Kubernetes, Redis, Kafka, or a plugin platform without a demonstrated requirement and an approved decision.
- Keep human approval explicit for consequential organization changes.
- Treat GitHub `main` as the source of truth; task reports and local snapshots do not establish repository state.
