import { PrismaClient } from '@prisma/client';
import type { DatabaseHealth } from '@ois/contracts';

const DATABASE_PROBE_TIMEOUT_MS = 5000;

let prismaInstance: PrismaClient<{ log: [{ emit: 'event'; level: 'error' }] }> | null = null;
let configuredDatabaseUrl: string | undefined;
let activeReadinessProbes = 0;

function isIdlePoolCloseEvent(target: string, message: string): boolean {
  return target === 'quaint::connector::postgres::native' && /kind:\s*Closed\b/i.test(message);
}

function sanitizeDatabaseErrorMessage(raw: string): string {
  return raw.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');
}

function normalizeDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) {
    return undefined;
  }

  let normalized = rawUrl.trim();
  if (
    (normalized.startsWith('"') && normalized.endsWith('"')) ||
    (normalized.startsWith("'") && normalized.endsWith("'"))
  ) {
    normalized = normalized.slice(1, -1).trim();
  }

  return normalized.length > 0 ? normalized : undefined;
}

function isValidPostgresUrl(url: string): boolean {
  if (!/^postgres(ql)?:\/\//i.test(url)) {
    return false;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:';
  } catch {
    return false;
  }
}

export function getPrismaClient(databaseUrl?: string): PrismaClient | null {
  const effectiveUrl = normalizeDatabaseUrl(databaseUrl);
  if (!effectiveUrl || !isValidPostgresUrl(effectiveUrl)) {
    return null;
  }

  if (!prismaInstance || configuredDatabaseUrl !== effectiveUrl) {
    configuredDatabaseUrl = effectiveUrl;
    const client = new PrismaClient({
      datasourceUrl: effectiveUrl,
      log: [{ emit: 'event', level: 'error' }],
    });

    client.$on('error', (event) => {
      if (activeReadinessProbes > 0 || isIdlePoolCloseEvent(event.target, event.message)) {
        return;
      }

      console.error(
        JSON.stringify({
          level: 'error',
          component: 'ois-api',
          source: 'prisma',
          timestamp: new Date().toISOString(),
          target: event.target,
          message: sanitizeDatabaseErrorMessage(event.message),
        }),
      );
    });

    prismaInstance = client;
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
  const effectiveUrl = normalizeDatabaseUrl(databaseUrl);

  if (!effectiveUrl) {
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

  if (!isValidPostgresUrl(effectiveUrl)) {
    return {
      status: 'unavailable',
      provider: 'postgresql',
      orm: 'prisma',
      configured: true,
      latencyMs: null,
      message: 'DATABASE_URL must be a valid postgresql:// or postgres:// connection string.',
      checkedAt,
    };
  }

  const client = getPrismaClient(effectiveUrl);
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
  activeReadinessProbes += 1;

  try {
    await Promise.race([
      (async () => {
        await client.$connect();
        try {
          await client.$queryRaw`SELECT 1`;
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (/closed/i.test(msg)) {
            await client.$queryRaw`SELECT 1`;
          } else {
            throw err;
          }
        }
      })(),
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
  } catch {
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
    activeReadinessProbes = Math.max(0, activeReadinessProbes - 1);
    if (timer) {
      clearTimeout(timer);
    }
  }
}
