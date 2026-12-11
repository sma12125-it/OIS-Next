import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional(),
);

export const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  APP_URL: optionalNonEmptyString,
  DATABASE_URL: optionalNonEmptyString,
  CORS_ORIGIN: optionalNonEmptyString,
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

export function parseApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  return ApiEnvSchema.parse(source);
}

export const SERVICE_NAME = 'ois-api';
export const SERVICE_VERSION = '0.1.0';
