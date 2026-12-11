import { z } from 'zod';

export const RuntimeEnvironmentSchema = z.enum(['development', 'test', 'production']);
export type RuntimeEnvironment = z.infer<typeof RuntimeEnvironmentSchema>;

export const LivenessStatusSchema = z.enum(['ok']);
export type LivenessStatus = z.infer<typeof LivenessStatusSchema>;

export const ReadinessStatusSchema = z.enum(['ready', 'degraded']);
export type ReadinessStatus = z.infer<typeof ReadinessStatusSchema>;

export const DatabaseHealthStatusSchema = z.enum([
  'connected',
  'unconfigured',
  'unavailable',
]);
export type DatabaseHealthStatus = z.infer<typeof DatabaseHealthStatusSchema>;

export const ApiCheckSchema = z.object({
  status: z.enum(['ok']),
  message: z.string().min(1),
});
export type ApiCheck = z.infer<typeof ApiCheckSchema>;

export const DatabaseHealthSchema = z.object({
  status: DatabaseHealthStatusSchema,
  provider: z.literal('postgresql'),
  orm: z.literal('prisma'),
  configured: z.boolean(),
  latencyMs: z.number().int().nonnegative().nullable(),
  message: z.string().min(1),
  checkedAt: z.string().datetime(),
});
export type DatabaseHealth = z.infer<typeof DatabaseHealthSchema>;

export const LivenessResponseSchema = z.object({
  status: LivenessStatusSchema,
  service: z.string().min(1),
  version: z.string().min(1),
  environment: RuntimeEnvironmentSchema,
  uptimeSeconds: z.number().nonnegative(),
  timestamp: z.string().datetime(),
});
export type LivenessResponse = z.infer<typeof LivenessResponseSchema>;

export const ReadinessResponseSchema = z.object({
  status: ReadinessStatusSchema,
  service: z.string().min(1),
  version: z.string().min(1),
  environment: RuntimeEnvironmentSchema,
  uptimeSeconds: z.number().nonnegative(),
  timestamp: z.string().datetime(),
  checks: z.object({
    api: ApiCheckSchema,
    database: DatabaseHealthSchema,
  }),
});
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
