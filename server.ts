import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseApiEnv, SERVICE_NAME } from './packages/config/src/index.ts';
import { createApiApp } from './apps/api/src/app.ts';
import { ensureChiefAiSchema } from './apps/api/src/db/ensureChiefAiSchema.ts';
import { disconnectPrisma, getPrismaClient } from './apps/api/src/db/prisma.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const env = parseApiEnv();

  const prisma = getPrismaClient(env.DATABASE_URL);
  if (prisma && env.DATABASE_URL) {
    void ensureChiefAiSchema(prisma, env.DATABASE_URL).catch(() => {});
  }

  const app = createApiApp(env, false);
  const httpServer = http.createServer(app);
  let closeVite: (() => Promise<void>) | null = null;

  if (env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }

    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(503).send('Web application bundle not built. Run npm run build first.');
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'apps/web/vite.config.ts'),
      server: {
        middlewareMode: true,
        ws: {
          server: httpServer,
        },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });

    closeVite = () => vite.close();
    app.use(vite.middlewares);
  }

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[${SERVICE_NAME}] Runtime listening on http://0.0.0.0:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string): void => {
    console.log(`[${SERVICE_NAME}] Received ${signal}, closing runtime...`);
    httpServer.close(async () => {
      if (closeVite) {
        await closeVite();
      }
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void startServer();
