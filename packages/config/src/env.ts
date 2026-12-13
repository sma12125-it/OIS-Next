import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrlString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().url().optional(),
);

const optionalDegradedStatusCode = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().int().min(400).max(599).default(503),
);

const aiProviderSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.toLowerCase())
    .default('mock'),
);

const aiTimeoutMsSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().int().min(1).max(300_000).default(30_000),
);

export const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  APP_URL: optionalNonEmptyString,
  DATABASE_URL: optionalNonEmptyString,
  CORS_ORIGIN: optionalNonEmptyString,
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  HEALTH_DEGRADED_STATUS_CODE: optionalDegradedStatusCode,
  AI_PROVIDER: aiProviderSchema,
  AI_DEFAULT_MODEL: optionalNonEmptyString,
  AI_TIMEOUT_MS: aiTimeoutMsSchema,
  AI_API_KEY: optionalNonEmptyString,
  AI_BASE_URL: optionalUrlString,
  AI_OPENAI_API_KEY: optionalNonEmptyString,
  AI_OPENAI_BASE_URL: optionalUrlString,
  AI_GEMINI_API_KEY: optionalNonEmptyString,
  AI_OLLAMA_BASE_URL: optionalUrlString,
  OIS_ENCRYPTION_KEY: optionalNonEmptyString,
  OIS_ENCRYPTION_KEY_ID: optionalNonEmptyString,
  OIS_ENCRYPTION_PREVIOUS_KEYS: optionalNonEmptyString,
});

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

export interface AiProviderCredentialConfig {
  apiKey?: string;
  baseUrl?: string;
}

export interface AiGatewayConfig {
  provider: string;
  defaultModel?: string;
  timeoutMs: number;
  defaultCredentials: AiProviderCredentialConfig;
  providers: Record<string, AiProviderCredentialConfig>;
}

export function resolveAiGatewayConfig(env: ApiEnv): AiGatewayConfig {
  return {
    provider: env.AI_PROVIDER,
    defaultModel: env.AI_DEFAULT_MODEL,
    timeoutMs: env.AI_TIMEOUT_MS,
    defaultCredentials: {
      apiKey: env.AI_API_KEY,
      baseUrl: env.AI_BASE_URL,
    },
    providers: {
      openai: {
        apiKey: env.AI_OPENAI_API_KEY ?? env.AI_API_KEY,
        baseUrl: env.AI_OPENAI_BASE_URL ?? env.AI_BASE_URL,
      },
      gemini: {
        apiKey: env.AI_GEMINI_API_KEY ?? env.AI_API_KEY,
        baseUrl: env.AI_BASE_URL,
      },
      ollama: {
        apiKey: env.AI_API_KEY,
        baseUrl: env.AI_OLLAMA_BASE_URL ?? env.AI_BASE_URL,
      },
    },
  };
}

export function parseApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const hasExplicitHealthCode =
    typeof source.HEALTH_DEGRADED_STATUS_CODE === 'string' &&
    source.HEALTH_DEGRADED_STATUS_CODE.trim() !== '';

  const isAiStudioPreview = Boolean(source.APPLET_ID && source.NGINX_PORT);

  const normalizedSource: Record<string, string | undefined> =
    !hasExplicitHealthCode && isAiStudioPreview
      ? { ...source, HEALTH_DEGRADED_STATUS_CODE: '424' }
      : source;

  return ApiEnvSchema.parse(normalizedSource);
}

export const SERVICE_NAME = 'ois-api';
export const SERVICE_VERSION = '0.1.0';
