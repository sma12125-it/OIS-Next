import { z } from 'zod';

export const AiProviderIdSchema = z.enum(['mock', 'gemini', 'openai', 'ollama']);
export type AiProviderId = z.infer<typeof AiProviderIdSchema>;

export const ConfigurableAiProviderIdSchema = z.enum(['gemini', 'openai', 'ollama']);
export type ConfigurableAiProviderId = z.infer<typeof ConfigurableAiProviderIdSchema>;

export const AiProviderCredentialSourceSchema = z.enum([
  'stored',
  'environment',
  'none',
]);
export type AiProviderCredentialSource = z.infer<typeof AiProviderCredentialSourceSchema>;

export const AiProviderLastTestStatusSchema = z.enum(['ok', 'failed']);
export type AiProviderLastTestStatus = z.infer<typeof AiProviderLastTestStatusSchema>;

export const AiProviderConfigSummarySchema = z.object({
  provider: ConfigurableAiProviderIdSchema,
  enabled: z.boolean(),
  configured: z.boolean(),
  isActive: z.boolean(),
  hasStoredApiKey: z.boolean(),
  hasEnvApiKey: z.boolean(),
  credentialSource: AiProviderCredentialSourceSchema,
  model: z.string().nullable(),
  effectiveModel: z.string().min(1),
  baseUrl: z.string().nullable(),
  effectiveBaseUrl: z.string().min(1),
  updatedAt: z.string().datetime().nullable(),
  lastTestedAt: z.string().datetime().nullable(),
  lastTestStatus: AiProviderLastTestStatusSchema.nullable(),
  lastTestMessage: z.string().nullable(),
});
export type AiProviderConfigSummary = z.infer<typeof AiProviderConfigSummarySchema>;

export const AiSettingsEncryptionStatusSchema = z.object({
  configured: z.boolean(),
  valid: z.boolean(),
  keyId: z.string().nullable(),
  message: z.string().min(1),
});
export type AiSettingsEncryptionStatus = z.infer<typeof AiSettingsEncryptionStatusSchema>;

export const AiSettingsPersistenceStatusSchema = z.object({
  status: z.enum(['connected', 'unconfigured', 'unavailable']),
  persistent: z.boolean(),
  message: z.string().min(1),
});
export type AiSettingsPersistenceStatus = z.infer<typeof AiSettingsPersistenceStatusSchema>;

export const AiProvidersSettingsResponseSchema = z.object({
  activeProvider: AiProviderIdSchema,
  activeProviderSource: z.enum(['database', 'environment', 'default']),
  persistence: AiSettingsPersistenceStatusSchema,
  encryption: AiSettingsEncryptionStatusSchema,
  providers: z.array(AiProviderConfigSummarySchema),
});
export type AiProvidersSettingsResponse = z.infer<typeof AiProvidersSettingsResponseSchema>;

const optionalTrimmedStringOrNull = z.preprocess(
  (value) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    }
    return value;
  },
  z.string().min(1).max(200).nullable().optional(),
);

const optionalHttpUrlOrNull = z.preprocess(
  (value) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    }
    return value;
  },
  z
    .string()
    .url('Base URL must be a valid http:// or https:// URL.')
    .refine(
      (url) => url.startsWith('http://') || url.startsWith('https://'),
      'Base URL must use http:// or https:// protocol.',
    )
    .nullable()
    .optional(),
);

const optionalApiKeyInput = z.preprocess(
  (value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    }
    return value;
  },
  z.string().min(1).max(512).optional(),
);

export const SaveAiProviderConfigRequestSchema = z.object({
  enabled: z.boolean().optional(),
  apiKey: optionalApiKeyInput,
  clearApiKey: z.boolean().optional(),
  model: optionalTrimmedStringOrNull,
  baseUrl: optionalHttpUrlOrNull,
});
export type SaveAiProviderConfigRequest = z.infer<typeof SaveAiProviderConfigRequestSchema>;

export const SaveAiProviderConfigResponseSchema = z.object({
  provider: AiProviderConfigSummarySchema,
  activeProvider: AiProviderIdSchema,
});
export type SaveAiProviderConfigResponse = z.infer<typeof SaveAiProviderConfigResponseSchema>;

export const DeleteAiProviderConfigResponseSchema = z.object({
  deleted: z.boolean(),
  provider: ConfigurableAiProviderIdSchema,
  summary: AiProviderConfigSummarySchema,
  activeProvider: AiProviderIdSchema,
});
export type DeleteAiProviderConfigResponse = z.infer<typeof DeleteAiProviderConfigResponseSchema>;

export const SelectActiveAiProviderRequestSchema = z.object({
  provider: AiProviderIdSchema,
});
export type SelectActiveAiProviderRequest = z.infer<typeof SelectActiveAiProviderRequestSchema>;

export const SelectActiveAiProviderResponseSchema = z.object({
  activeProvider: AiProviderIdSchema,
  activeProviderSource: z.enum(['database', 'environment', 'default']),
});
export type SelectActiveAiProviderResponse = z.infer<typeof SelectActiveAiProviderResponseSchema>;

export const TestAiProviderRequestSchema = z
  .object({
    apiKey: optionalApiKeyInput,
    model: optionalTrimmedStringOrNull,
    baseUrl: optionalHttpUrlOrNull,
  })
  .optional();
export type TestAiProviderRequest = z.infer<typeof TestAiProviderRequestSchema>;

export const TestAiProviderResponseSchema = z.object({
  provider: AiProviderIdSchema,
  success: z.boolean(),
  latencyMs: z.number().int().nonnegative(),
  model: z.string().min(1),
  message: z.string().min(1),
  errorCode: z.string().nullable(),
});
export type TestAiProviderResponse = z.infer<typeof TestAiProviderResponseSchema>;

export const RotateEncryptionKeysResponseSchema = z.object({
  rotatedCount: z.number().int().nonnegative(),
  activeKeyId: z.string().min(1),
});
export type RotateEncryptionKeysResponse = z.infer<typeof RotateEncryptionKeysResponseSchema>;

export const AiProviderModelInfoSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().nullable(),
  supportedMethods: z.array(z.string()),
  inputTokenLimit: z.number().int().nonnegative().nullable(),
  outputTokenLimit: z.number().int().nonnegative().nullable(),
  compatible: z.boolean(),
  incompatibilityReason: z.string().nullable(),
});
export type AiProviderModelInfo = z.infer<typeof AiProviderModelInfoSchema>;

export const DiscoverAiProviderModelsResponseSchema = z.object({
  provider: ConfigurableAiProviderIdSchema,
  models: z.array(AiProviderModelInfoSchema),
  fetchedAt: z.string().datetime(),
  compatibleCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
});
export type DiscoverAiProviderModelsResponse = z.infer<typeof DiscoverAiProviderModelsResponseSchema>;
