# OIS Next

**AI Organization Operating Environment — Foundation Baseline (`OIS-NEXT-M0-001`)**

OIS Next is structured as an npm workspaces TypeScript monorepo separating the web client, Express API runtime, shared Zod contracts, reusable UI primitives, environment configuration, Docker infrastructure, and architectural documentation.

## Workspace Layout

- `apps/web` (`@ois/web`) — React + TypeScript + Vite + Tailwind CSS v4 frontend entry screen
- `apps/api` (`@ois/api`) — Node.js + Express + TypeScript backend API and Prisma/PostgreSQL data layer
- `packages/contracts` (`@ois/contracts`) — Shared Zod schemas and TypeScript types for API contracts
- `packages/ui` (`@ois/ui`) — Reusable UI primitives and Light/Dark theme tokens
- `packages/config` (`@ois/config`) — Zod-validated environment configuration loader
- `infrastructure/docker` — Local PostgreSQL 16 Docker Compose setup
- `docs/` — Architecture, ADRs, roadmap, and milestone task records

## Development Commands

```bash
# Integrated runtime on port 3000 (Express API + Vite middleware)
npm run dev

# Standalone API and Web servers (in separate terminals)
npm run dev:api
npm run dev:web

# Typecheck & build
npm run lint
npm run build

# Prisma client generation & database migrations
npm run db:generate
npm run db:migrate
```

## Health Endpoints

- `GET /api/v1/health/live` — Process liveness check (`LivenessResponseSchema`)
- `GET /api/v1/health/ready` — API + PostgreSQL/Prisma readiness probe (`ReadinessResponseSchema`)
