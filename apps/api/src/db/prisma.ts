import { PrismaClient } from '@prisma/client';
import type { DatabaseHealth } from '@ois/contracts';

const DATABASE_PROBE_TIMEOUT_MS = 2500;

let prismaInstance: PrismaClient | null = null;
let configuredDatabaseUrl: string | undefined;

export function getPrismaClient(databaseUrl?: string): PrismaClient | null {
  const effectiveUrl = databaseUrl?.trim();
  if (!effectiveUrl) {
    return null;
  }

  if (!prismaInstance || configuredDatabaseUrl !== effectiveUrl) {
    configuredDatabaseUrl = effectiveUrl;
    prismaInstance = new PrismaClient({
      datasourceUrl: effectiveUrl,
      log: ['error'],
    });
  }

  return prismaInstance;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
    configuredDatabaseUrl = undefined;
  }
}

export async function checkDatabaseHealth(databaseUrl?: string): Promise<DatabaseHealth> {
  const checkedAt = new Date().toISOString();
  const client = getPrismaClient(databaseUrl);

  if (!client) {
    return {
      status: 'unconfigured',
      provider: 'postgresql',
      orm: 'prisma',
      configured: false,
      latencyMs: null,
      message:
        'DATABASE_URL is not configured. Start local PostgreSQL or supply DATABASE_URL to enable database readiness.',
      checkedAt,
    };
  }

  const startedAt = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      client.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Database readiness probe timed out.'));
        }, DATABASE_PROBE_TIMEOUT_MS);
      }),
    ]);

    return {
      status: 'connected',
      provider: 'postgresql',
      orm: 'prisma',
      configured: true,
      latencyMs: Math.max(0, Date.now() - startedAt),
      message: 'PostgreSQL connection verified via Prisma.',
      checkedAt,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
    console.warn('[ois-api] Database readiness probe failed:', errorMessage);

    return {
      status: 'unavailable',
      provider: 'postgresql',
      orm: 'prisma',
      configured: true,
      latencyMs: null,
      message: 'PostgreSQL is configured but currently unreachable.',
      checkedAt,
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
