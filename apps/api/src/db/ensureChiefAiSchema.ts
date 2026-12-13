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
}

async function hasRequiredOisTables(prisma: PrismaClient): Promise<boolean> {
  const rows = await prisma.$queryRaw<TableRegclassRow[]>`
    SELECT
      to_regclass('public."ChiefAiConversation"')::text AS conv_table,
      to_regclass('public."ChiefAiMessage"')::text AS msg_table,
      to_regclass('public."AiProviderSetting"')::text AS provider_table,
      to_regclass('public."SystemSetting"')::text AS setting_table
  `;
  const row = rows[0];
  return Boolean(
    row?.conv_table && row?.msg_table && row?.provider_table && row?.setting_table,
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
