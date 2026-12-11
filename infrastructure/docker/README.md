# Local PostgreSQL Infrastructure

This directory contains the local container configuration for PostgreSQL 16 used by OIS Next.

## Start PostgreSQL

```bash
cp .env.example .env
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env up -d
```

## Verify Database Readiness

```bash
docker compose -f infrastructure/docker/docker-compose.yml ps
npm run db:generate
npm run db:migrate
```

## Stop PostgreSQL

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```
