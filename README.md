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

- `GET /api/v1/health/live` — Process liveness check (`LivenessResponseSchema`, HTTP `200`, independent of PostgreSQL)
- `GET /api/v1/health/ready` — API + PostgreSQL/Prisma readiness probe (`ReadinessResponseSchema`, HTTP `200` when ready)
  - Degraded HTTP status is controlled server-side via `HEALTH_DEGRADED_STATUS_CODE`:
    - Standard Cloud / On-Premises / Hybrid default: `503`
    - Google AI Studio preview: `424` (avoids nginx `error_page 502 503 504 = /warmup.html` interception while preserving non-2xx readiness signaling and JSON output)

## Environment & Credentials

- Copy `.env.example` to `.env` for local development only.
- Sample values in `.env.example` and `infrastructure/docker/docker-compose.yml` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`) are **development-only defaults** for local Docker PostgreSQL. Never reuse development defaults in staging or production.
- Production deployments must set `NODE_ENV="production"` and inject `DATABASE_URL` and runtime configuration from an external secret manager.

## Runtime & AI Studio Compatibility

- The active full-stack runtime (`npm run dev` / `npm run start`) boots `server.ts`, mounting `@ois/api` alongside `@ois/web` (`apps/web/vite.config.ts`).
- Root `vite.config.ts`, `index.html`, and `src/*` are retained as Google AI Studio Build compatibility shims (`DISABLE_HMR` and root preview/template entry expectations) and delegate to `apps/web`.
