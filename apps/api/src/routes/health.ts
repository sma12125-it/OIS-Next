import { Router } from 'express';
import type { ApiEnv } from '@ois/config';
import { SERVICE_NAME, SERVICE_VERSION } from '@ois/config';
import { LivenessResponseSchema, ReadinessResponseSchema } from '@ois/contracts';
import { checkDatabaseHealth } from '../db/prisma.ts';

export function createHealthRouter(env: ApiEnv): Router {
  const router = Router();

  router.get('/live', (_req, res) => {
    const payload = LivenessResponseSchema.parse({
      status: 'ok',
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(payload);
  });

  router.get('/ready', async (_req, res, next) => {
    try {
      const database = await checkDatabaseHealth(env.DATABASE_URL);
      const isReady = database.status === 'connected';

      const payload = ReadinessResponseSchema.parse({
        status: isReady ? 'ready' : 'degraded',
        service: SERVICE_NAME,
        version: SERVICE_VERSION,
        environment: env.NODE_ENV,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        checks: {
          api: {
            status: 'ok',
            message: 'Express API runtime is accepting requests.',
          },
          database,
        },
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(isReady ? 200 : env.HEALTH_DEGRADED_STATUS_CODE).json(payload);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
