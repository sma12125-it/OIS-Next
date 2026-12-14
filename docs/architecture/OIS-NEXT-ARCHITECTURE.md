# OIS Next — System Architecture

| Field | Value |
|---|---|
| Product | Organization Intelligence System — OIS Next |
| Document | System Architecture |
| Version | 1.0 |
| Status | Approved Architecture Baseline |
| Language | English |
| Architecture Style | Modular Monolith |
| Deployment Model | Cloud / On-Premises / Hybrid |
| Primary Product | OIS Web Environment |
| Last Updated | 2026-12-13 |

---

# 1. Purpose

This document defines the architectural foundation of **OIS Next**.

It establishes the system structure, technology stack, architectural boundaries, development principles, deployment strategy, and implementation roadmap.

OIS Next is a new implementation of the OIS vision. It is not a continuation of the previous repository's implementation.

The previous OIS repository remains a reference for concepts and domain knowledge, but OIS Next has its own architecture and implementation baseline.

This document is the primary architectural reference for all OIS Next development tasks.

All implementation work must comply with this architecture unless an explicit architectural decision is approved.

# 2. Product Vision

OIS is an **AI Organization Operating Environment**.

It enables humans to describe organizational goals and ideas through a unified intelligent workspace.

After understanding the user's intent, OIS can:

1. Analyze the proposed business or organizational goal.
2. Conduct structured discovery interviews.
3. Provide professional business consultation.
4. Design an organization blueprint.
5. Present the proposed structure and execution plan.
6. Obtain explicit human approval.
7. Create the approved organization through OIS Runtime capabilities.

The long-term vision is to provide an environment in which organizations can be designed, created, operated, monitored, and improved through integrated intelligence and runtime capabilities.

OIS is not intended to be:

- A traditional ERP.
- A collection of disconnected dashboards.
- A simple AI chatbot.
- A static organization chart generator.
- A framework that requires users to understand technical architecture.

**Core principle: Complexity belongs inside the system, not in the user's workflow.**

# 3. Architectural Principles

The following principles govern all architectural and implementation decisions.

## 3.1 MVP First

Implement only what is required by the current milestone.

Avoid speculative infrastructure, unnecessary abstractions, and premature optimization.

## 3.2 Architecture Before Code

Architectural boundaries and contracts must be defined before implementation.

Implementation tools must not independently redefine system architecture.

## 3.3 Modular Monolith

OIS Next uses a modular monolithic architecture.

Modules have clear responsibilities and boundaries but are deployed as one primary backend application.

Microservices are not part of the initial architecture.

## 3.4 Technology Independence

Business logic must not depend directly on specific infrastructure vendors, AI providers, or deployment platforms.

External technologies must be replaceable through defined interfaces and adapters.

## 3.5 Human Governance

AI can analyze, recommend, design, and prepare execution plans.

Sensitive organizational changes and creation operations require explicit human approval.

AI must never bypass approval requirements.

## 3.6 Reusable Foundations

Prefer shared infrastructure and reusable capabilities over isolated implementations.

## 3.7 Preserve Existing Decisions

Implementation tasks must not introduce architectural changes without an approved decision.

## 3.8 Execution Quality

Working software, maintainability, predictable behavior, and user experience take priority over documentation volume and unnecessary complexity.

# 4. System Architecture Overview

OIS Next consists of four primary areas:

1. Web Client
2. Backend Application
3. Shared Contracts and Packages
4. Infrastructure

```text
                    HUMAN USER
                         |
                         v
              +---------------------+
              |    OIS Web Client   |
              |                     |
              |  OIS Web Environment|
              |  Desktop Shell      |
              |  Internal Apps      |
              +---------------------+
                         |
                  REST API / SSE
                         |
                         v
              +---------------------+
              |   Backend Runtime   |
              |                     |
              |   API Layer         |
              |   Application      |
              |   Domain Modules   |
              |   AI Gateway       |
              |   Runtime Services |
              +---------------------+
                         |
              +----------+----------+
              |          |          |
              v          v          v
          PostgreSQL   AI Providers  Storage
              |
              v
          Persistent Data

              Shared Contracts
              connect Client
              and Backend
```

The backend is the authoritative owner of business rules, permissions, approval enforcement, and persistent state.

The frontend is responsible for presentation and user interaction.

# 5. Technology Stack

The initial technology stack is defined below.

## 5.1 Frontend

| Area | Technology |
|---|---|
| Framework | React |
| Language | TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui + Radix UI |
| Client State | Zustand |
| Server State | TanStack Query |
| Validation | Zod |
| Icons | Lucide |

## 5.2 Backend

| Area | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| HTTP Framework | Express |
| API Style | REST |
| API Documentation | OpenAPI |
| Streaming | Server-Sent Events (SSE) |
| Validation | Zod |

## 5.3 Database and Persistence

| Area | Technology |
|---|---|
| Primary Database | PostgreSQL |
| ORM | Prisma |
| Database Schema | Prisma Schema |
| Migrations | Prisma Migrate |
| File Storage | Replaceable Storage Adapter |

PostgreSQL is the primary persistent data source.

Business logic must not depend directly on database-specific implementation details.

## 5.4 Development and Deployment

| Area | Technology |
|---|---|
| Package Management | npm |
| Workspace Management | npm Workspaces |
| Repository Model | Monorepo |
| Containerization | Docker |
| Local Development | Node.js + npm |
| Deployment | Cloud / On-Premises / Hybrid |

The architecture must remain deployable independently of Google AI Studio.

Google AI Studio Build is an initial development environment, not a mandatory runtime platform.

# 6. Monorepo Structure

OIS Next uses a monorepo to maintain shared contracts, consistent dependencies, and coordinated development.

Initial target structure:

```text
OIS-Next/
|
+-- apps/
|   |
|   +-- web/
|   |   +-- src/
|   |   +-- package.json
|   |
|   +-- api/
|       +-- src/
|       +-- package.json
|
+-- packages/
|   |
|   +-- contracts/
|   +-- config/
|   +-- ui/
|
+-- prisma/
|   +-- schema.prisma
|   +-- migrations/
|
+-- docs/
|   |
|   +-- architecture/
|   +-- adr/
|   +-- tasks/
|   +-- roadmap/
|
+-- docker-compose.yml
+-- package.json
+-- tsconfig.json
+-- .env.example
+-- README.md
```

This is the target structural baseline.

Directories and packages should be introduced when required by implementation tasks, not merely to create empty abstractions.

# 7. Architectural Modules

The backend follows a modular structure.

Each module owns its business responsibilities and exposes clearly defined interfaces.

The initial and planned module boundaries are:

| Module | Responsibility |
|---|---|
| API | HTTP endpoints, request handling, API composition |
| Identity | Authentication and identity integration |
| Organization | Organization lifecycle and organizational entities |
| Chief AI | Primary AI interaction and orchestration |
| Discovery | Structured discovery and interview workflows |
| Consultant | Professional business consultation |
| Blueprint | Organization design and blueprint management |
| Generation | Approved blueprint materialization |
| Runtime | Execution and operational capabilities |
| Governance | Approval policies and decision control |
| Persistence | Database access and repository implementations |
| AI Gateway | Provider-independent AI access |

Not every module must be implemented in the initial milestone.

Module boundaries must remain clear as the system grows.

# 8. AI Gateway Architecture

AI capabilities must be independent of specific AI vendors.

OIS Next introduces a centralized AI Gateway.

```text
            Application Modules
                    |
                    v
              AI Gateway
                    |
          Provider Abstraction
                    |
          +---------+---------+
          |         |         |
          v         v         v
        Gemini    OpenAI    Ollama
          |         |         |
          +---------+---------+
                    |
              AI Responses
```

The AI Gateway is responsible for:

- Provider-independent interfaces.
- Provider selection and routing.
- Request and response normalization.
- Provider configuration.
- Capability handling.
- Error normalization.
- Future support for multiple providers.

Individual business modules must not directly depend on vendor SDKs.

Provider-specific code belongs inside provider adapters.

Gemini may be used as an initial provider adapter, but it must not become a mandatory product dependency.

The architecture must allow local, remote, and cloud AI providers to be introduced or replaced without rewriting business modules.

Runtime provider selection and encrypted provider credentials (for Gemini, Ollama, and OpenAI-compatible endpoints, alongside explicit development/testing `mock` mode) are managed in backend Settings storage and resolved dynamically by the AI Gateway without requiring server restarts. Selected live providers must never silently fall back to `mock` mode when credentials are missing or invalid.

Live provider model discovery (such as retrieving available Google Gemini models via server-side REST calls with `x-goog-api-key` authentication) and model capability validation remain encapsulated inside the respective provider adapter and backend Settings service; `ChiefAiService` and shared domain contracts remain vendor-neutral, and unavailable/incompatible models are rejected rather than silently substituted.

When configuring **Ollama** in Cloud, On-Premises, or Hybrid deployments, the configured Base URL resolves from the **backend application host**, not from the user's browser; remote deployments targeting a local Ollama instance must expose Ollama on a backend-reachable network address.

Advanced capabilities such as failover, load balancing, caching, and provider health management are future extensions and must be introduced only when required.

# 9. API Architecture

The backend exposes versioned REST APIs.

Initial API prefix:

`/api/v1`

API responsibilities include:

- Request validation.
- Authentication and authorization integration.
- Business operation dispatch.
- Standardized responses.
- Error handling.
- Health and readiness endpoints.

OpenAPI is the API documentation contract.

Zod schemas in shared contracts are used to validate data crossing application boundaries.

The frontend must not independently redefine backend data contracts.

## 9.1 Streaming

Server-Sent Events (SSE) are the initial streaming mechanism.

SSE is intended for server-to-client updates such as:

- AI response streaming.
- Long-running operation progress.
- Execution status.
- Workflow updates.

WebSocket infrastructure is not required for the initial implementation.

# 10. Persistence Architecture

PostgreSQL is the authoritative primary database.

Prisma provides database access and schema management.

Persistence responsibilities must be separated from domain and application logic.

```text
Application Services
        |
        v
Repository Interfaces
        |
        v
Persistence Adapters
        |
        v
Prisma Client
        |
        v
PostgreSQL
```

Rules:

1. Domain logic must not directly depend on Prisma.
2. Database access must be centralized.
3. Schema changes must be managed through migrations.
4. Persistent data must survive application restarts.
5. Database configuration must be supplied through environment variables.
6. Secrets must never be committed to source control.

File storage must use an abstraction so that local storage, on-premises storage, and compatible object storage can be supported.

# 11. Deployment Architecture

OIS Next must support three deployment models.

## 11.1 Cloud

OIS can be deployed on cloud infrastructure.

## 11.2 On-Premises

OIS can run within an organization's own infrastructure.

## 11.3 Hybrid

OIS can combine local infrastructure with remote services.

Hybrid readiness is an architectural requirement, but it does not mean distributed microservices are required.

The initial deployment model is a Docker-compatible application with PostgreSQL.

Infrastructure-specific implementations must remain replaceable.

Redis, Kafka, Kubernetes, and distributed service infrastructure are not part of the initial baseline.

They may be introduced later only when measurable requirements justify them.

# 12. Security and Identity

Security must be considered from the beginning of architecture design.

The identity architecture should remain compatible with standard OIDC-based identity providers.

Initial security principles:

- Secrets are stored outside source code.
- Environment variables provide deployment configuration.
- Backend authorization is authoritative.
- Sensitive operations require server-side approval enforcement.
- API inputs are validated.
- Persistent data access is controlled.
- Production configuration must not use development credentials.
- Auditability must be preserved for important operations.
- Provider API keys stored via Settings are encrypted server-side using AES-256-GCM authenticated encryption (`OIS_ENCRYPTION_KEY`, `OIS_ENCRYPTION_KEY_ID`, and optional `OIS_ENCRYPTION_PREVIOUS_KEYS` for key rotation), bound with per-provider AAD context, and never returned in plaintext to frontend responses or logs. Saving API keys rejects missing or invalid encryption keys rather than downgrading to plaintext.

Full authentication implementation is not part of M0.

Identity and authorization capabilities will be introduced in the appropriate milestone.

# 13. OIS Web Environment

OIS Next is primarily a web-based intelligent workspace.

The user should experience OIS as one integrated environment rather than a collection of unrelated web pages.

Major capabilities should eventually be presented as internal OIS Applications.

Examples:

- Chief AI Studio
- Organization Studio
- Organization Blueprint
- Runtime Console
- Process Designer
- Organization Memory
- Monitoring Dashboard

These applications must share a consistent navigation and interaction model.

The Desktop Shell and Window Manager are introduced in M1.

M0 establishes only the necessary visual and technical foundation.

# 14. UX and UI Constitution

The user experience is a core architectural concern.

OIS must be powerful internally while remaining simple and predictable for users.

## 14.1 UX Principles

- Complexity belongs inside the system, not in the user's workflow.
- Every view should have a clear primary purpose.
- Navigation must be predictable.
- Prefer progressive disclosure over exposing every capability at once.
- Avoid unnecessary dialogs and duplicated navigation paths.
- Avoid excessive notifications.
- Use clear, human-readable language.
- AI must provide useful capabilities, not decorative effects.

## 14.2 Visual Direction

OIS should have a professional, refined, calm, and distinctive enterprise visual identity.

The interface should use:

- Comfortable whitespace.
- Clear typography hierarchy.
- Restrained expressive colors.
- Meaningful iconography.
- Subtle depth.
- Consistent spacing.
- Reusable components.
- Responsive layouts.

Avoid:

- Default purple/blue AI gradients.
- Glowing AI orbs.
- Robot or humanoid assistant illustrations.
- Neon effects.
- Excessive glassmorphism.
- Neural network backgrounds.
- Chat bubbles dominating every screen.
- Generic card grids without functional purpose.
- Unnecessary animations.

## 14.3 Initial Design Tokens

| Token | Value |
|---|---|
| Background | `#F5F7F5` |
| Surface | `#FFFFFF` |
| Main Text | `#202A29` |
| Secondary Text | `#687572` |
| Primary Accent | `#177C72` |
| Accent Soft | `#DCEFEA` |
| Secondary Accent | `#C28B52` |
| Border | `#E2E8E5` |
| Success | `#27845B` |
| Warning | `#B77A2D` |
| Danger | `#C34E4E` |
| Info | `#477A9B` |

These are semantic design tokens.

Components must consume semantic tokens rather than hardcoding colors.

Both light and dark themes must be supported.

## 14.4 Accessibility and Localization

- WCAG AA is the target accessibility baseline.
- Keyboard navigation must be supported.
- Focus states must remain visible.
- Reduced-motion preferences must be respected.
- Persian (`fa`, RTL) and English (`en`, LTR) localization are first-class across the Desktop Shell, Settings, System Status, Chief AI, and normalized error messages, driven by centralized translation dictionaries, persisted preference (`ois-next-locale`), CSS logical layout utilities, bidirectional icon mirroring, and `Vazirmatn` typography for Persian.
- Desktop is the primary workspace experience.
- Mobile must provide a responsive full-screen application experience.

# 15. Application Model

OIS capabilities should be implemented as applications within the shared environment when they represent major user-facing modules.

Applications must not independently implement global navigation, identity, theme management, or shared workspace behavior.

Shared infrastructure owns these concerns.

Each application owns its specific domain workflow and presentation.

This model prevents fragmented user experiences and duplicated application infrastructure.

# 16. Human Approval and Governance

Human approval is a fundamental system invariant.

The system distinguishes between:

- Analysis.
- Recommendations.
- Proposed changes.
- Approved decisions.
- Executed operations.

AI-generated proposals must not automatically become organizational reality.

The intended lifecycle is:

```text
User Intent
    |
    v
AI Analysis
    |
    v
Professional Recommendation
    |
    v
Proposed Blueprint
    |
    v
Human Review
    |
    v
Explicit Approval
    |
    v
Authorized Generation
    |
    v
Runtime Execution
```

Approval enforcement must ultimately be implemented in backend services.

Frontend confirmation alone is not a security or governance boundary.

# 17. Development and Execution Strategy

OIS Next development uses milestone-based implementation.

Frontend and backend workstreams should run in parallel whenever their contracts and file boundaries are defined.

Shared contracts must be established before dependent parallel implementation begins.

The implementation workflow is:

1. Project Status.
2. Current Version.
3. Current Phase.
4. Current Milestone.
5. Current Task.
6. Goal.
7. Architecture Review.
8. Task Specification.
9. Implementation Prompt.
10. Manual Verification.
11. Git Commit Recommendation.

Cursor or other coding agents act as implementation engineers.

They must not independently make architectural decisions.

Each task must define:

- Goal.
- Context.
- Files.
- Constraints.
- Acceptance Criteria.

# 18. Version Roadmap

OIS Next development is divided into the following milestones.

## M0 — Foundation

Goal: Establish a reliable technical foundation.

Scope:

- Monorepo foundation.
- React and TypeScript frontend.
- Node.js and Express backend.
- Shared contracts.
- API health endpoints.
- PostgreSQL and Prisma foundation.
- Environment configuration.
- Docker development database.
- Initial design tokens.
- Light and dark theme foundation.

Out of scope:

- Authentication implementation.
- Desktop Shell.
- Window Manager.
- AI integrations.
- Organization generation.

## M1 — Web Desktop Environment

Goal: Deliver the integrated OIS workspace.

Scope:

- Desktop Shell.
- Application Runtime.
- Central Window Manager.
- Window lifecycle management.
- Dock / Taskbar.
- Application launching and switching.
- Desktop navigation.
- Shared workspace state.
- Responsive behavior.

Window Manager responsibilities include:

- Open.
- Close.
- Minimize.
- Restore.
- Maximize.
- Move.
- Resize.
- Focus management.
- Multiple simultaneous windows.

Window state must be centrally managed.

Applications must not implement independent window-management systems.

## M2 — Chief AI Platform

Goal: Establish the primary intelligent interaction layer.

Scope:

- Chief AI application.
- AI Gateway integration.
- Provider abstraction.
- Conversation workflow.
- Streaming responses.
- AI configuration.
- Provider error handling.
- Conversation context foundation.

Chief AI is the primary human interface to OIS.

## M3 — Discovery and Business Goal

Goal: Convert user ideas into structured organizational intent.

Scope:

- Discovery workflow.
- Structured interview.
- Context collection.
- Business Goal definition.
- Interview state management.
- Goal review and confirmation.

Implementation boundary: Delivered as the `discovery` backend domain module (`apps/api/src/discovery/`) and Desktop application (`apps/web/src/apps/discovery/`), reusing `AiGateway` and `ChiefAiService`, persisting relational Business Goals and immutable `DiscoveryGoalVersion` snapshots in PostgreSQL, enforcing server-side 9-dimension validation before human approval, and exposing the typed `M4DiscoveryHandoff` contract (`GET /api/v1/discovery/projects/:projectId/handoff`) for M4 consumption.

## M4 — Consultation and Organization Blueprint

Goal: Transform approved business intent into a professional organization design.

Scope:

- Consultant Engine integration.
- Business analysis.
- Organizational recommendations.
- Department and role planning.
- Initial resource planning.
- Organization Blueprint.
- Blueprint review and approval.

## M5 — Organization Generation

Goal: Materialize approved blueprints through OIS Runtime capabilities.

Scope:

- Organization Generator.
- Runtime integration.
- Organization creation.
- Initial structure generation.
- Professional and role configuration.
- Process and workspace initialization.
- Generation status and error handling.

Generation must respect the approved blueprint and governance rules.

## M6 — Productization

Goal: Prepare OIS Next for broader operational use.

Scope:

- Product-level settings.
- Improved operational visibility.
- Deployment hardening.
- Security improvements.
- Monitoring and diagnostics.
- Documentation completion.
- User experience refinement.
- Release preparation.

Features beyond the defined milestones must be placed in the future backlog unless explicitly approved.

# 19. Explicit Non-Goals

The following capabilities are not part of the initial OIS Next scope:

- Autonomous organization management.
- Traditional enterprise ERP.
- Marketplace.
- Self-learning organization platform.
- Distributed microservices architecture.
- Kubernetes-based infrastructure.
- Multi-company ecosystem.
- Replacement of the host operating system.
- Mandatory dependency on a specific AI vendor.
- Premature distributed infrastructure.
- Unnecessary infrastructure complexity.

These capabilities may be reconsidered only through future architectural decisions.

# 20. Architecture Decision Records

Significant architecture changes must be recorded as Architecture Decision Records (ADRs).

ADRs should be stored under:

`docs/adr/`

Initial decisions:

| ADR | Decision |
|---|---|
| ADR-0001 | OIS Next is a clean implementation in a separate repository. |
| ADR-0002 | Modular Monolith is the initial backend architecture. |
| ADR-0003 | React, TypeScript, and Vite are the frontend foundation. |
| ADR-0004 | Node.js, TypeScript, and Express are the backend foundation. |
| ADR-0005 | PostgreSQL and Prisma provide the initial persistence foundation. |
| ADR-0006 | Shared Zod contracts define cross-application data contracts. |
| ADR-0007 | AI integration must use a vendor-independent AI Gateway. |
| ADR-0008 | Deployment must support Cloud, On-Premises, and Hybrid environments. |
| ADR-0009 | OIS uses an integrated Web Environment with internal applications. |
| ADR-0010 | Human approval is mandatory for sensitive organizational operations. |
| ADR-0011 | UX must follow the OIS UX and UI Constitution. |

These decisions establish the proposed baseline. Changes require explicit architectural review.

# 21. Architecture Success Criteria

The architecture is considered successfully established when:

1. Frontend and backend have clear boundaries.
2. Shared contracts are used consistently.
3. Backend business logic is independent of UI implementation.
4. AI providers can be replaced without changing business modules.
5. PostgreSQL is the authoritative persistent data source.
6. Deployment is not dependent on Google AI Studio.
7. Cloud, On-Premises, and Hybrid deployment remain viable.
8. Internal applications share the same workspace infrastructure.
9. Human approval is enforced by backend services.
10. The system remains modular and maintainable without premature distributed complexity.
11. The interface remains professional, accessible, and predictable.

# 22. Change Management

This document is the architectural baseline for OIS Next.

All implementation tasks must follow its constraints.

Any proposed change that affects:

- Technology stack.
- Module boundaries.
- Data ownership.
- AI Gateway.
- Deployment architecture.
- Security and governance.
- Application model.
- UX Constitution.

must be reviewed before implementation.

Architectural changes must be recorded in an ADR and reflected in the relevant task specifications.

---

## 23. Architecture Approval Record

The project owner approved this architecture baseline on 2026-12-11. This approval authorizes implementation within the documented scope and constraints. It does not authorize unreviewed architectural changes; material deviations still require an ADR and explicit approval.

**End of Document**

OIS Next — System Architecture

Architecture Baseline: 1.0

Status: Approved — Human Approval Received (2026-12-11)
