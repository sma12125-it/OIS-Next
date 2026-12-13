import 'dotenv/config';
import { parseApiEnv, SERVICE_NAME } from '@ois/config';
import { createApiApp } from './app.ts';
import { ensureChiefAiSchema } from './db/ensureChiefAiSchema.ts';
import { disconnectPrisma, getPrismaClient } from './db/prisma.ts';

const env = parseApiEnv();
const prisma = getPrismaClient(env.DATABASE_URL);
if (prisma && env.DATABASE_URL) {
  void ensureChiefAiSchema(prisma, env.DATABASE_URL).catch(() => {});
}

const app = createApiApp(env, true);

const server = app.listen(env.API_PORT, '0.0.0.0', () => {
  console.log(`[${SERVICE_NAME}] Standalone API listening on http://0.0.0.0:${env.API_PORT}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[${SERVICE_NAME}] Received ${signal}, shutting down...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
