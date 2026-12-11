# Architecture Overview — OIS Next

## System Shape

OIS Next is an AI Organization Operating Environment designed around an internal application platform served over a clear separation of client, API, shared contracts, and relational persistence.

At milestone `M0-001`, the repository establishes the canonical workspace boundaries without introducing authentication, domain modules, AI providers, or the Desktop Window Manager shell.

## Package & Application Boundaries

1. **`apps/web` (`@ois/web`)**
   - Renders the entry interface and consumes `/api/v1/health/*` endpoints.
   - Validates incoming API payloads at runtime using `@ois/contracts`.
   - Must never hold secrets, API keys, or direct database access.

2. **`apps/api` (`@ois/api`)**
   - Independent Express application exposing versioned `/api/v1/*` routes.
   - Uses `apps/api/prisma/schema.prisma` for PostgreSQL access via Prisma ORM.
   - Reports database state (`connected`, `unconfigured`, `unavailable`) clearly via `/api/v1/health/ready`.

3. **`packages/contracts` (`@ois/contracts`)**
   - Single source of truth for request/response schemas using Zod and inferred TypeScript types.

4. **`packages/ui` (`@ois/ui`)**
   - Shared presentational primitives and Light/Dark theme helpers.

5. **`packages/config` (`@ois/config`)**
   - Environment schema parsing (`parseApiEnv`) keeping configuration external to source code.
