# ADR-0001: Foundation Monorepo & Runtime Stack

- **Status:** Accepted
- **Milestone:** OIS-NEXT-M0-001

## Decision

Establish OIS Next using:
- **Monorepo:** npm workspaces (`apps/*`, `packages/*`)
- **Language:** TypeScript across frontend, backend, and shared packages
- **Frontend:** React 19, Vite, Tailwind CSS v4 with Light/Dark theme tokens
- **Backend:** Node.js + Express
- **Contracts & Validation:** Zod (`@ois/contracts`)
- **Canonical Database & ORM:** PostgreSQL + Prisma (`apps/api/prisma/schema.prisma`)

## Consequences

- Frontend and backend remain strictly decoupled behind `/api/v1/*` and shared Zod contracts.
- Local development uses `infrastructure/docker/docker-compose.yml` for PostgreSQL 16.
- Cloud/hosted preview environments without a provisioned `DATABASE_URL` still boot cleanly and report database readiness transparently as `unconfigured` or `unavailable`.
