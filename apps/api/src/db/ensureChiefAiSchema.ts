import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { PrismaClient } from '@prisma/client';

const execFileAsync = promisify(execFile);

const verifiedDatabaseUrls = new Set<string>();
const inflightSchemaEnsures = new Map<string, Promise<void>>();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PRISMA_SCHEMA_PATH = path.resolve(__dirname, '../../prisma/schema.prisma');

interface TableRegclassRow {
  conv_table: string | null;
  msg_table: string | null;
  provider_table: string | null;
  setting_table: string | null;
  discovery_project_table: string | null;
  discovery_goal_table: string | null;
  discovery_stakeholder_table: string | null;
  discovery_metric_table: string | null;
  discovery_assumption_table: string | null;
  discovery_risk_table: string | null;
  discovery_version_table: string | null;
  discovery_validation_table: string | null;
  discovery_suggestion_table: string | null;
}

async function hasRequiredOisTables(prisma: PrismaClient): Promise<boolean> {
  const rows = await prisma.$queryRaw<TableRegclassRow[]>`
    SELECT
      to_regclass('public."ChiefAiConversation"')::text AS conv_table,
      to_regclass('public."ChiefAiMessage"')::text AS msg_table,
      to_regclass('public."AiProviderSetting"')::text AS provider_table,
      to_regclass('public."SystemSetting"')::text AS setting_table,
      to_regclass('public."DiscoveryProject"')::text AS discovery_project_table,
      to_regclass('public."DiscoveryBusinessGoal"')::text AS discovery_goal_table,
      to_regclass('public."DiscoveryStakeholder"')::text AS discovery_stakeholder_table,
      to_regclass('public."DiscoverySuccessMetric"')::text AS discovery_metric_table,
      to_regclass('public."DiscoveryAssumption"')::text AS discovery_assumption_table,
      to_regclass('public."DiscoveryRisk"')::text AS discovery_risk_table,
      to_regclass('public."DiscoveryGoalVersion"')::text AS discovery_version_table,
      to_regclass('public."DiscoveryValidationReport"')::text AS discovery_validation_table,
      to_regclass('public."DiscoveryAiSuggestion"')::text AS discovery_suggestion_table
  `;
  const row = rows[0];
  return Boolean(
    row?.conv_table &&
      row?.msg_table &&
      row?.provider_table &&
      row?.setting_table &&
      row?.discovery_project_table &&
      row?.discovery_goal_table &&
      row?.discovery_stakeholder_table &&
      row?.discovery_metric_table &&
      row?.discovery_assumption_table &&
      row?.discovery_risk_table &&
      row?.discovery_version_table &&
      row?.discovery_validation_table &&
      row?.discovery_suggestion_table,
  );
}

async function tryRunPrismaMigrateDeploy(databaseUrl: string): Promise<boolean> {
  if (!fs.existsSync(PRISMA_SCHEMA_PATH)) {
    return false;
  }

  try {
    const cliUrl = import.meta.resolve('prisma/build/index.js');
    const cliPath = fileURLToPath(cliUrl);

    await execFileAsync(
      process.execPath,
      [cliPath, 'migrate', 'deploy', '--schema', PRISMA_SCHEMA_PATH],
      {
        env: {
          ...process.env,
          DATABASE_URL: databaseUrl,
        },
        timeout: 20_000,
        maxBuffer: 1024 * 1024,
      },
    );

    return true;
  } catch {
    return false;
  }
}

async function applyIdempotentOisDdl(prisma: PrismaClient): Promise<void> {
  const statements: string[] = [
    'SELECT pg_advisory_xact_lock(74920131)',
    `DO $$ BEGIN
      CREATE TYPE "ChiefAiMessageRole" AS ENUM ('user', 'assistant');
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$`,
    `DO $$ BEGIN
      CREATE TYPE "ChiefAiMessageStatus" AS ENUM ('streaming', 'completed', 'interrupted', 'failed');
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "ChiefAiConversation" (
      "id" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "contextJson" JSONB,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "ChiefAiConversation_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE TABLE IF NOT EXISTS "ChiefAiMessage" (
      "id" TEXT NOT NULL,
      "conversationId" TEXT NOT NULL,
      "sequence" INTEGER NOT NULL,
      "role" "ChiefAiMessageRole" NOT NULL,
      "content" TEXT NOT NULL,
      "status" "ChiefAiMessageStatus" NOT NULL DEFAULT 'completed',
      "provider" TEXT,
      "model" TEXT,
      "errorCode" TEXT,
      "errorMessage" TEXT,
      "metadataJson" JSONB,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "ChiefAiMessage_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "ChiefAiConversation_updatedAt_idx" ON "ChiefAiConversation"("updatedAt" DESC)`,
    `CREATE INDEX IF NOT EXISTS "ChiefAiMessage_conversationId_sequence_idx" ON "ChiefAiMessage"("conversationId", "sequence")`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "ChiefAiMessage_conversationId_sequence_key" ON "ChiefAiMessage"("conversationId", "sequence")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ChiefAiMessage_conversationId_fkey'
      ) THEN
        ALTER TABLE "ChiefAiMessage"
          ADD CONSTRAINT "ChiefAiMessage_conversationId_fkey"
          FOREIGN KEY ("conversationId")
          REFERENCES "ChiefAiConversation"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "AiProviderSetting" (
      "provider" TEXT NOT NULL,
      "enabled" BOOLEAN NOT NULL DEFAULT true,
      "model" TEXT,
      "baseUrl" TEXT,
      "encryptedApiKey" TEXT,
      "encryptionKeyId" TEXT,
      "lastTestedAt" TIMESTAMP(3),
      "lastTestStatus" TEXT,
      "lastTestMessage" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "AiProviderSetting_pkey" PRIMARY KEY ("provider")
    )`,
    `CREATE TABLE IF NOT EXISTS "SystemSetting" (
      "key" TEXT NOT NULL,
      "value" TEXT NOT NULL,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
    )`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryProject" (
      "id" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "summary" TEXT NOT NULL DEFAULT '',
      "status" TEXT NOT NULL DEFAULT 'active',
      "conversationId" TEXT,
      "archivedAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryProject_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "DiscoveryProject_conversationId_key" ON "DiscoveryProject"("conversationId")`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryProject_status_updatedAt_idx" ON "DiscoveryProject"("status", "updatedAt" DESC)`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryProject_conversationId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryProject"
          ADD CONSTRAINT "DiscoveryProject_conversationId_fkey"
          FOREIGN KEY ("conversationId")
          REFERENCES "ChiefAiConversation"("id")
          ON DELETE SET NULL
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryBusinessGoal" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "version" INTEGER NOT NULL DEFAULT 1,
      "status" TEXT NOT NULL DEFAULT 'draft',
      "priority" TEXT NOT NULL DEFAULT 'medium',
      "title" TEXT NOT NULL DEFAULT '',
      "businessContext" TEXT NOT NULL DEFAULT '',
      "problemStatement" TEXT NOT NULL DEFAULT '',
      "currentState" TEXT NOT NULL DEFAULT '',
      "desiredFutureState" TEXT NOT NULL DEFAULT '',
      "businessValue" TEXT NOT NULL DEFAULT '',
      "expectedOutcomesJson" JSONB NOT NULL DEFAULT '[]',
      "constraintsJson" JSONB NOT NULL DEFAULT '[]',
      "approvedAt" TIMESTAMP(3),
      "approvedBy" TEXT,
      "approvalNotes" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryBusinessGoal_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "DiscoveryBusinessGoal_projectId_key" ON "DiscoveryBusinessGoal"("projectId")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryBusinessGoal_projectId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryBusinessGoal"
          ADD CONSTRAINT "DiscoveryBusinessGoal_projectId_fkey"
          FOREIGN KEY ("projectId")
          REFERENCES "DiscoveryProject"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryStakeholder" (
      "id" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "role" TEXT NOT NULL,
      "influenceLevel" TEXT NOT NULL DEFAULT 'medium',
      "interestLevel" TEXT NOT NULL DEFAULT 'medium',
      "needs" TEXT NOT NULL DEFAULT '',
      "concerns" TEXT NOT NULL DEFAULT '',
      "origin" TEXT NOT NULL DEFAULT 'user',
      "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryStakeholder_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryStakeholder_goalId_idx" ON "DiscoveryStakeholder"("goalId")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryStakeholder_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryStakeholder"
          ADD CONSTRAINT "DiscoveryStakeholder_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoverySuccessMetric" (
      "id" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "baseline" TEXT NOT NULL DEFAULT '',
      "target" TEXT NOT NULL DEFAULT '',
      "unit" TEXT NOT NULL DEFAULT '',
      "timeframe" TEXT NOT NULL DEFAULT '',
      "measurementMethod" TEXT NOT NULL DEFAULT '',
      "origin" TEXT NOT NULL DEFAULT 'user',
      "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoverySuccessMetric_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoverySuccessMetric_goalId_idx" ON "DiscoverySuccessMetric"("goalId")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoverySuccessMetric_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoverySuccessMetric"
          ADD CONSTRAINT "DiscoverySuccessMetric_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryAssumption" (
      "id" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "statement" TEXT NOT NULL,
      "category" TEXT NOT NULL DEFAULT 'operational',
      "impactIfWrong" TEXT NOT NULL DEFAULT '',
      "validated" BOOLEAN NOT NULL DEFAULT false,
      "origin" TEXT NOT NULL DEFAULT 'user',
      "certainty" TEXT NOT NULL DEFAULT 'assumption',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryAssumption_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryAssumption_goalId_idx" ON "DiscoveryAssumption"("goalId")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryAssumption_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryAssumption"
          ADD CONSTRAINT "DiscoveryAssumption_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryRisk" (
      "id" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "kind" TEXT NOT NULL DEFAULT 'risk',
      "title" TEXT NOT NULL,
      "description" TEXT NOT NULL DEFAULT '',
      "severity" TEXT NOT NULL DEFAULT 'medium',
      "likelihood" TEXT NOT NULL DEFAULT 'medium',
      "mitigation" TEXT NOT NULL DEFAULT '',
      "dependencyOwner" TEXT NOT NULL DEFAULT '',
      "origin" TEXT NOT NULL DEFAULT 'user',
      "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryRisk_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryRisk_goalId_idx" ON "DiscoveryRisk"("goalId")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryRisk_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryRisk"
          ADD CONSTRAINT "DiscoveryRisk_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryGoalVersion" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "version" INTEGER NOT NULL,
      "status" TEXT NOT NULL,
      "changeSummary" TEXT NOT NULL DEFAULT '',
      "snapshotJson" JSONB NOT NULL,
      "approvedAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "DiscoveryGoalVersion_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryGoalVersion_projectId_version_idx" ON "DiscoveryGoalVersion"("projectId", "version" DESC)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "DiscoveryGoalVersion_projectId_version_key" ON "DiscoveryGoalVersion"("projectId", "version")`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryGoalVersion_projectId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryGoalVersion"
          ADD CONSTRAINT "DiscoveryGoalVersion_projectId_fkey"
          FOREIGN KEY ("projectId")
          REFERENCES "DiscoveryProject"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryGoalVersion_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryGoalVersion"
          ADD CONSTRAINT "DiscoveryGoalVersion_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryValidationReport" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "goalId" TEXT NOT NULL,
      "goalVersion" INTEGER NOT NULL,
      "status" TEXT NOT NULL,
      "aiAssisted" BOOLEAN NOT NULL DEFAULT false,
      "provider" TEXT,
      "model" TEXT,
      "checksJson" JSONB NOT NULL,
      "missingJson" JSONB NOT NULL,
      "conflictsJson" JSONB NOT NULL,
      "suggestionsJson" JSONB NOT NULL,
      "questionsJson" JSONB NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "DiscoveryValidationReport_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryValidationReport_projectId_createdAt_idx" ON "DiscoveryValidationReport"("projectId", "createdAt" DESC)`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryValidationReport_projectId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryValidationReport"
          ADD CONSTRAINT "DiscoveryValidationReport_projectId_fkey"
          FOREIGN KEY ("projectId")
          REFERENCES "DiscoveryProject"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryValidationReport_goalId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryValidationReport"
          ADD CONSTRAINT "DiscoveryValidationReport_goalId_fkey"
          FOREIGN KEY ("goalId")
          REFERENCES "DiscoveryBusinessGoal"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
    `CREATE TABLE IF NOT EXISTS "DiscoveryAiSuggestion" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "targetType" TEXT NOT NULL,
      "fieldKey" TEXT,
      "summary" TEXT NOT NULL,
      "rationale" TEXT NOT NULL DEFAULT '',
      "proposedJson" JSONB NOT NULL,
      "status" TEXT NOT NULL DEFAULT 'pending',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "DiscoveryAiSuggestion_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "DiscoveryAiSuggestion_projectId_status_createdAt_idx" ON "DiscoveryAiSuggestion"("projectId", "status", "createdAt" DESC)`,
    `DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'DiscoveryAiSuggestion_projectId_fkey'
      ) THEN
        ALTER TABLE "DiscoveryAiSuggestion"
          ADD CONSTRAINT "DiscoveryAiSuggestion_projectId_fkey"
          FOREIGN KEY ("projectId")
          REFERENCES "DiscoveryProject"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE;
      END IF;
    END $$`,
  ];

  await prisma.$transaction(async (tx) => {
    for (const statement of statements) {
      await tx.$executeRawUnsafe(statement);
    }
  });
}

export async function ensureChiefAiSchema(
  prisma: PrismaClient,
  databaseUrl: string,
): Promise<void> {
  if (verifiedDatabaseUrls.has(databaseUrl)) {
    return;
  }

  const existing = inflightSchemaEnsures.get(databaseUrl);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    if (await hasRequiredOisTables(prisma)) {
      verifiedDatabaseUrls.add(databaseUrl);
      return;
    }

    await tryRunPrismaMigrateDeploy(databaseUrl);

    if (await hasRequiredOisTables(prisma)) {
      verifiedDatabaseUrls.add(databaseUrl);
      return;
    }

    await applyIdempotentOisDdl(prisma);

    if (await hasRequiredOisTables(prisma)) {
      verifiedDatabaseUrls.add(databaseUrl);
    }
  })().finally(() => {
    inflightSchemaEnsures.delete(databaseUrl);
  });

  inflightSchemaEnsures.set(databaseUrl, task);
  return task;
}

export function resetChiefAiSchemaCacheForTest(): void {
  verifiedDatabaseUrls.clear();
  inflightSchemaEnsures.clear();
}
