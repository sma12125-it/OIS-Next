import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import type { ApiEnv } from '@ois/config';
import { createHealthRouter } from './routes/health.ts';

export function createApiApp(env: ApiEnv, mountStandaloneApiHandlers = true): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (env.CORS_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', env.CORS_ORIGIN);
      res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use('/api/v1/health', createHealthRouter(env));

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'not_found',
      message: 'The requested API endpoint does not exist.',
    });
  });

  if (mountStandaloneApiHandlers) {
    app.use((_req: Request, res: Response) => {
      res.status(404).json({
        error: 'not_found',
        message: 'Route not found on standalone API server.',
      });
    });
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    console.error('[ois-api] Unhandled request error:', message);
    res.status(500).json({
      error: 'internal_server_error',
      message: 'An unexpected internal error occurred.',
    });
  });

  return app;
}
