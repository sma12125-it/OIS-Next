# Task: OIS-NEXT-M0-001 — Repository Bootstrap & Runtime Skeleton

## Scope

Implement only the technical runtime foundation for OIS Next:
- Separated workspace layout (`apps/web`, `apps/api`, `packages/contracts`, `packages/ui`, `packages/config`)
- Shared Zod health contracts (`LivenessResponseSchema`, `ReadinessResponseSchema`)
- Backend endpoints `/api/v1/health/live` and `/api/v1/health/ready`
- PostgreSQL + Prisma schema and lazy health check
- Local PostgreSQL Docker configuration (`infrastructure/docker/docker-compose.yml`)
- Minimal Light/Dark entry screen displaying live backend & database readiness
