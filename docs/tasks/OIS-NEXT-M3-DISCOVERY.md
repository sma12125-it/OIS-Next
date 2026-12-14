# OIS-NEXT-M3 — Discovery & Business Goal: Implementation Report

| Field | Value |
|---|---|
| Task ID | `OIS-NEXT-M3-DISCOVERY` |
| Milestone | M3 — Discovery & Business Goal |
| Status | Implemented — Automated Verification Passed; Pending Live PostgreSQL, Browser E2E, and Formal Acceptance Review |
| Date | 2026-12-14 |
| Architecture Alignment | Modular Monolith (`apps/api`, `apps/web`, `packages/contracts`), Reuses M2 AI Gateway, AI Provider Settings, and Chief AI |

---

## 1. Summary of Delivered Capabilities

Milestone M3 implements **Discovery**, the structured business analysis workspace inside the OIS Next Web Desktop Environment that turns initial ideas, operational challenges, and stakeholder context into validated, versioned **Business Goals** ready for M4 (Consultation & Blueprint).

### A. Shared Contracts & M4 Handoff Boundary (`packages/contracts/src/discovery.ts`)
- Defined and exported Zod schemas and TypeScript contracts for:
  - `DiscoveryProjectSummary`, `DiscoveryProjectDetail`, `DiscoveryBusinessGoal`
  - Relational domain items: `DiscoveryStakeholder`, `DiscoverySuccessMetric`, `DiscoveryAssumption`, `DiscoveryRisk` (`risk` / `dependency`)
  - Structured goal lists: `DiscoveryOutcomeItem`, `DiscoveryConstraintItem`
  - Origin (`user`, `ai_suggested`, `ai_accepted`) and certainty (`confirmed_fact`, `assumption`, `ai_suggestion`) markers
  - 9-dimension `DiscoveryValidationReport` (`incomplete`, `needs_attention`, `ready_for_approval`, `validated`)
  - `DiscoveryAiSuggestion`, `DiscoveryGoalVersion`, `DiscoveryGoalVersionSnapshot`
  - Clean M4 handoff contract: `M4DiscoveryHandoffSchema` (`contractVersion: '1.0'`) — M4 Consultation & Blueprint itself is explicitly out of scope and untouched.

### B. PostgreSQL Persistence, Migration & Bootstrap (`apps/api/prisma/`)
- Added 9 relational tables to `apps/api/prisma/schema.prisma` and migration `apps/api/prisma/migrations/20261213021500_add_discovery_business_goals/migration.sql`:
  - `DiscoveryProject` (linked 1:1 to `ChiefAiConversation` for persisted contextual consultation)
  - `DiscoveryBusinessGoal`
  - `DiscoveryStakeholder`
  - `DiscoverySuccessMetric`
  - `DiscoveryAssumption`
  - `DiscoveryRisk`
  - `DiscoveryGoalVersion`
  - `DiscoveryValidationReport`
  - `DiscoveryAiSuggestion`
- Added idempotent `regclass` checks and DDL bootstrap in `apps/api/src/db/ensureChiefAiSchema.ts` matching Chief AI's startup resilience pattern.

### C. Discovery Backend Module & API (`apps/api/src/discovery/`, `apps/api/src/routes/discovery.ts`)
- **Service & Repository (`service.ts`, `repository.ts`):**
  - Full project CRUD, active/archived filtering, archive/restore, and safe delete protection (blocks hard deletion of validated projects).
  - Transactional mutations (`prisma.$transaction`): editing an already-`validated` Business Goal preserves prior approved snapshots in `DiscoveryGoalVersion` and transitions the active working draft to `version + 1` (`draft`).
  - Returns explicit `503 database_unavailable` when `DATABASE_URL` is unconfigured or unreachable — no silent in-memory fallback.
- **9-Dimension Validation Engine (`validation.ts`):**
  - Evaluates `problemClarity`, `outcomeClarity`, `businessValue`, `measurability`, `stakeholderCoverage`, `constraintsCoverage`, `assumptionsCoverage`, `risksCoverage`, and `internalConsistency`.
  - Detects missing information, conflicting or unconfirmed items (including unmitigated high risks and unaccepted `ai_suggestion` items), improvement suggestions, and unresolved questions, with optional Chief AI analytical review.
  - Server-side human approval gate (`POST /api/v1/discovery/projects/:projectId/approve`): rejects approval with `409 validation_failed` if any blocking gap or conflict remains; upon approval, locks the version as `validated`, records an immutable `DiscoveryGoalVersion` snapshot, and unlocks `GET /api/v1/discovery/projects/:projectId/handoff`.
- **Chief AI Reuse (`apps/api/src/chief-ai/service.ts`, `aiExtraction.ts`):**
  - Extended `ChiefAiService.streamMessage` with optional `systemPromptOverride` so Discovery injects full project context without duplicating Chief AI streaming, locking, persistence, or retry infrastructure.
  - Structured suggestion extraction (`POST .../extract`) stores candidates as `pending` `DiscoveryAiSuggestion` rows; user confirmation (`accept` as `confirmed_fact` or `assumption` with optional inline edits, or `dismiss`) is strictly required and never silently overwrites confirmed data.

### D. Bilingual Desktop Application (`apps/web/src/apps/discovery/`, `apps/web/src/desktop/`)
- Registered `discovery` (`Discovery` / `اکتشاف و هدف`, category `Strategy` / `استراتژی`, Lucide `Target` icon) in `types.ts`, `appMetadata.ts`, and `registry.ts`.
- Implemented `DiscoveryApp.tsx`, `DiscoverySections.tsx`, `DiscoveryAssistPanel.tsx`, `DiscoveryWorkspaceUtils.ts`, and `apps/web/src/lib/discoveryClient.ts`:
  - Progressive disclosure across 7 stages: Overview & Context, Problem & Outcomes, Stakeholders, Metrics & Constraints, Assumptions & Risks, Validation & Approval (including Business Goal Summary & M4 Handoff Inspector), and Version History.
  - Integrated Chief AI Discovery Partner side panel with quick prompts, live SSE streaming, retry/stop, suggestion extraction, edit-before-accept review, and explicit certainty selection.
  - Complete English (`en`, LTR) and Persian (`fa`, RTL) translations with CSS logical layout properties and light/dark semantic tokens.

---

## 2. Verification Results

Executed after final implementation fixes:

| Check | Command | Result |
|---|---|---|
| Prisma Schema Validation | `DATABASE_URL="postgresql://localhost:5432/ois" npm --workspace=@ois/api exec -- prisma validate --schema=./prisma/schema.prisma` | Exit 0 |
| Prisma Client Generation | `DATABASE_URL="postgresql://localhost:5432/ois" npm run db:generate` | Exit 0 (Prisma Client v6.19.3) |
| Workspace Lint & Typecheck | `npm run lint` (`tsc --noEmit` across root + all 5 workspaces) | Exit 0 |
| `@ois/contracts` Tests | `npm --workspace=@ois/contracts run test` | 3/3 passed |
| `@ois/config` Tests | `npm --workspace=@ois/config run test` | 6/6 passed |
| `@ois/api` Tests | `npm --workspace=@ois/api run test` | 34/34 passed across 11 suites |
| `@ois/web` Tests | `npm --workspace=@ois/web run test` | 37/37 passed across 9 suites |

---

## 3. Environment Limitations & Next Verification Steps

- **Live PostgreSQL Execution:** `DATABASE_URL` is unset in this build container, so API integration tests exercised the in-memory `DiscoveryRepository` test double and verified `503 database_unavailable` behavior; live execution of `20261213021500_add_discovery_business_goals` against PostgreSQL should be verified in a DB-connected environment.
- **Live AI Provider & Browser E2E:** Streaming chat, structured suggestion extraction, and validation were verified with deterministic mock AI responses in automated tests; live Gemini/OpenAI/Ollama extraction and manual browser QA across desktop/mobile, light/dark, and LTR/RTL remain pending formal acceptance review.
- **Git Metadata:** `.git` metadata is not present in this container (`NO_GIT_METADATA`).
