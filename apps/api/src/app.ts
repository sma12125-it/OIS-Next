import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import type { ApiEnv } from '@ois/config';
import { createAiSettingsService, type AiSettingsService } from './ai-settings/service.ts';
import { createChiefAiService, type ChiefAiService } from './chief-ai/service.ts';
import { createDiscoveryService, type DiscoveryService } from './discovery/service.ts';
import { createAiSettingsRouter } from './routes/ai-settings.ts';
import { createChiefAiRouter } from './routes/chief-ai.ts';
import { createDiscoveryRouter } from './routes/discovery.ts';
import { createHealthRouter } from './routes/health.ts';

export interface CreateApiAppOptions {
  mountStandaloneApiHandlers?: boolean;
  aiSettingsService?: AiSettingsService;
  chiefAiService?: ChiefAiService;
  discoveryService?: DiscoveryService;
}

export function createApiApp(
  env: ApiEnv,
  mountOrOptions: boolean | CreateApiAppOptions = true,
): Express {
  const options: CreateApiAppOptions =
    typeof mountOrOptions === 'boolean'
      ? { mountStandaloneApiHandlers: mountOrOptions }
      : mountOrOptions;
  const mountStandaloneApiHandlers = options.mountStandaloneApiHandlers ?? true;
  const aiSettingsService = options.aiSettingsService ?? createAiSettingsService({ env });
  const chiefAiService =
    options.chiefAiService ?? createChiefAiService({ env, aiSettingsService });
  const discoveryService =
    options.discoveryService ??
    createDiscoveryService({ env, aiSettingsService, chiefAiService });

  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (env.CORS_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', env.CORS_ORIGIN);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use('/api/v1/health', createHealthRouter(env));
  app.use('/api/v1/chief-ai', createChiefAiRouter(chiefAiService));
  app.use('/api/v1/discovery', createDiscoveryRouter(discoveryService));
  app.use('/api/v1/settings/ai-providers', createAiSettingsRouter(aiSettingsService));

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
    if (error instanceof SyntaxError && 'status' in error && (error as { status?: number }).status === 400) {
      res.status(400).json({
        error: 'invalid_json',
        code: 'invalid_json',
        message: 'Request body must be valid JSON.',
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected server error';
    console.error('[ois-api] Unhandled request error:', message);
    res.status(500).json({
      error: 'internal_server_error',
      message: 'An unexpected internal error occurred.',
    });
  });

  return app;
}
