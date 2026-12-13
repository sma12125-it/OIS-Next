import { resolveAiGatewayConfig, type ApiEnv } from '@ois/config';
import type {
  AiProviderConfigSummary,
  AiProviderId,
  AiProvidersSettingsResponse,
  ConfigurableAiProviderId,
  DatabaseHealth,
  DeleteAiProviderConfigResponse,
  RotateEncryptionKeysResponse,
  SaveAiProviderConfigRequest,
  SaveAiProviderConfigResponse,
  SelectActiveAiProviderResponse,
  TestAiProviderRequest,
  TestAiProviderResponse,
} from '@ois/contracts';
import {
  AiGatewayError,
  createAiGateway,
  createBuiltInAiProviderRegistry,
  type AiProviderRegistry,
} from '../ai-gateway/index.ts';
import {
  isPrismaDatabaseConnectivityError,
  isPrismaSchemaMissingError,
} from '../chief-ai/repository.ts';
import { ensureChiefAiSchema } from '../db/ensureChiefAiSchema.ts';
import { checkDatabaseHealth, getPrismaClient } from '../db/prisma.ts';
import {
  createSecretBoxFromEnv,
  redactSecrets,
  SecretBoxError,
  type SecretBox,
} from '../security/secretBox.ts';
import {
  createPrismaAiProviderSettingsRepository,
  type AiProviderSettingsRepository,
  type StoredAiProviderRecord,
} from './repository.ts';

export const CONFIGURABLE_PROVIDERS: readonly ConfigurableAiProviderId[] = [
  'gemini',
  'ollama',
  'openai',
];

export const DEFAULT_PROVIDER_MODELS: Record<AiProviderId, string> = {
  mock: 'mock-ois-v1',
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4.1-mini',
  ollama: 'llama3.1',
};

export const DEFAULT_PROVIDER_BASE_URLS: Record<ConfigurableAiProviderId, string> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  ollama: 'http://localhost:11434/v1',
};

export class AiSettingsServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(params: {
    code: string;
    message: string;
    statusCode: number;
    retryable?: boolean;
    cause?: unknown;
  }) {
    super(params.message, params.cause !== undefined ? { cause: params.cause } : undefined);
    this.name = 'AiSettingsServiceError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
  }
}

export interface CreateAiSettingsServiceOptions {
  env: ApiEnv;
  registry?: AiProviderRegistry;
  repository?: AiProviderSettingsRepository | null;
  secretBox?: SecretBox;
  checkDatabase?: () => Promise<DatabaseHealth>;
}

export interface ResolvedRuntimeAiEnvironment {
  env: ApiEnv;
  activeProvider: AiProviderId;
  activeProviderSource: 'database' | 'environment' | 'default';
  effectiveModel: string;
  configurationError: AiGatewayError | null;
}

export interface AiSettingsService {
  getSettings(): Promise<AiProvidersSettingsResponse>;
  saveProviderConfig(
    provider: ConfigurableAiProviderId,
    input: SaveAiProviderConfigRequest,
  ): Promise<SaveAiProviderConfigResponse>;
  deleteProviderConfig(provider: ConfigurableAiProviderId): Promise<DeleteAiProviderConfigResponse>;
  selectActiveProvider(provider: AiProviderId): Promise<SelectActiveAiProviderResponse>;
  testProviderConnection(
    provider: AiProviderId,
    overrides?: TestAiProviderRequest,
    signal?: AbortSignal,
  ): Promise<TestAiProviderResponse>;
  rotateEncryptionKeys(): Promise<RotateEncryptionKeysResponse>;
  resolveRuntimeAiEnvironment(): Promise<ResolvedRuntimeAiEnvironment>;
}

function getAadContext(provider: ConfigurableAiProviderId): string {
  return `ois-next:ai-provider:${provider}`;
}

function getEnvProviderApiKey(env: ApiEnv, provider: ConfigurableAiProviderId): string | undefined {
  const gatewayCfg = resolveAiGatewayConfig(env);
  return gatewayCfg.providers[provider]?.apiKey;
}

function getEnvProviderBaseUrl(env: ApiEnv, provider: ConfigurableAiProviderId): string | undefined {
  const gatewayCfg = resolveAiGatewayConfig(env);
  return gatewayCfg.providers[provider]?.baseUrl;
}

function buildEffectiveEnvForProvider(params: {
  baseEnv: ApiEnv;
  provider: AiProviderId;
  model: string;
  baseUrl?: string;
  apiKey?: string;
}): ApiEnv {
  const next: ApiEnv = {
    ...params.baseEnv,
    AI_PROVIDER: params.provider,
    AI_DEFAULT_MODEL: params.model,
  };

  if (params.provider === 'gemini') {
    next.AI_GEMINI_API_KEY = params.apiKey;
    next.AI_BASE_URL = params.baseUrl;
  } else if (params.provider === 'openai') {
    next.AI_OPENAI_API_KEY = params.apiKey;
    next.AI_OPENAI_BASE_URL = params.baseUrl;
  } else if (params.provider === 'ollama') {
    next.AI_API_KEY = params.apiKey;
    next.AI_OLLAMA_BASE_URL = params.baseUrl;
  }

  return next;
}

function normalizeProviderIdFromEnv(raw: string): AiProviderId {
  if (raw === 'gemini' || raw === 'openai' || raw === 'ollama' || raw === 'mock') {
    return raw;
  }
  return 'mock';
}

export function createAiSettingsService(options: CreateAiSettingsServiceOptions): AiSettingsService {
  const registry = options.registry ?? createBuiltInAiProviderRegistry();
  const secretBox = options.secretBox ?? createSecretBoxFromEnv(options.env);
  const checkDb =
    options.checkDatabase ?? (() => checkDatabaseHealth(options.env.DATABASE_URL));

  const tryResolveRepository = async (): Promise<AiProviderSettingsRepository | null> => {
    if (options.repository !== undefined) {
      return options.repository;
    }

    const databaseUrl = options.env.DATABASE_URL?.trim();
    const prisma = getPrismaClient(databaseUrl);
    if (!prisma || !databaseUrl) {
      return null;
    }

    await ensureChiefAiSchema(prisma, databaseUrl);
    return createPrismaAiProviderSettingsRepository(prisma);
  };

  const requireRepository = async (): Promise<AiProviderSettingsRepository> => {
    try {
      const repo = await tryResolveRepository();
      if (!repo) {
        throw new AiSettingsServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL is not configured. Connect PostgreSQL to persist AI provider settings.',
          statusCode: 503,
          retryable: true,
        });
      }
      return repo;
    } catch (error) {
      if (error instanceof AiSettingsServiceError) {
        throw error;
      }
      if (isPrismaSchemaMissingError(error)) {
        throw new AiSettingsServiceError({
          code: 'database_schema_missing',
          message:
            'AI provider settings database tables are not initialized. Run Prisma migrations and retry.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      if (isPrismaDatabaseConnectivityError(error)) {
        throw new AiSettingsServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL is configured but currently unreachable. Unable to access provider settings.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      throw error;
    }
  };

  const withRepository = async <T>(
    operation: (repo: AiProviderSettingsRepository) => Promise<T>,
  ): Promise<T> => {
    try {
      const repo = await requireRepository();
      return await operation(repo);
    } catch (error) {
      if (error instanceof AiSettingsServiceError) {
        throw error;
      }
      if (isPrismaSchemaMissingError(error)) {
        throw new AiSettingsServiceError({
          code: 'database_schema_missing',
          message:
            'AI provider settings database tables are not initialized. Run Prisma migrations and retry.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      if (isPrismaDatabaseConnectivityError(error)) {
        throw new AiSettingsServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL is configured but currently unreachable. Unable to persist provider settings.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      throw error;
    }
  };

  const buildProviderSummary = (
    provider: ConfigurableAiProviderId,
    record: StoredAiProviderRecord | undefined,
    activeProvider: AiProviderId,
  ): AiProviderConfigSummary => {
    const enabled = record?.enabled ?? true;
    const hasStoredApiKey = Boolean(record?.encryptedApiKey);
    const hasEnvApiKey = Boolean(getEnvProviderApiKey(options.env, provider));
    const credentialSource = hasStoredApiKey
      ? 'stored'
      : hasEnvApiKey
        ? 'environment'
        : 'none';

    const effectiveModel =
      record?.model?.trim() ||
      (options.env.AI_PROVIDER === provider ? options.env.AI_DEFAULT_MODEL : undefined) ||
      DEFAULT_PROVIDER_MODELS[provider];

    const effectiveBaseUrl =
      record?.baseUrl?.trim() ||
      getEnvProviderBaseUrl(options.env, provider) ||
      DEFAULT_PROVIDER_BASE_URLS[provider];

    const configured =
      enabled &&
      (provider === 'ollama'
        ? Boolean(effectiveBaseUrl)
        : hasStoredApiKey || hasEnvApiKey);

    return {
      provider,
      enabled,
      configured,
      isActive: activeProvider === provider,
      hasStoredApiKey,
      hasEnvApiKey,
      credentialSource,
      model: record?.model ?? null,
      effectiveModel,
      baseUrl: record?.baseUrl ?? null,
      effectiveBaseUrl,
      updatedAt: record ? record.updatedAt.toISOString() : null,
      lastTestedAt: record?.lastTestedAt ? record.lastTestedAt.toISOString() : null,
      lastTestStatus: record?.lastTestStatus ?? null,
      lastTestMessage: record?.lastTestMessage ?? null,
    };
  };

  const resolveStoredActiveProvider = async (
    repo: AiProviderSettingsRepository | null,
  ): Promise<{
    activeProvider: AiProviderId;
    activeProviderSource: 'database' | 'environment' | 'default';
  }> => {
    const stored = repo ? await repo.getActiveProvider() : null;
    if (stored) {
      return { activeProvider: stored, activeProviderSource: 'database' };
    }

    const envProvider = normalizeProviderIdFromEnv(options.env.AI_PROVIDER);
    if (envProvider !== 'mock') {
      return { activeProvider: envProvider, activeProviderSource: 'environment' };
    }

    return { activeProvider: 'mock', activeProviderSource: 'default' };
  };

  const resolveCredentialsForProvider = (
    provider: ConfigurableAiProviderId,
    record: StoredAiProviderRecord | null,
    overrides?: TestAiProviderRequest,
  ): {
    apiKey?: string;
    baseUrl: string;
    model: string;
    enabled: boolean;
    decryptionError: SecretBoxError | null;
  } => {
    const enabled = record?.enabled ?? true;
    const model =
      overrides?.model?.trim() ||
      record?.model?.trim() ||
      (options.env.AI_PROVIDER === provider ? options.env.AI_DEFAULT_MODEL : undefined) ||
      DEFAULT_PROVIDER_MODELS[provider];

    const baseUrl =
      overrides?.baseUrl?.trim() ||
      record?.baseUrl?.trim() ||
      getEnvProviderBaseUrl(options.env, provider) ||
      DEFAULT_PROVIDER_BASE_URLS[provider];

    if (overrides?.apiKey) {
      return {
        apiKey: overrides.apiKey.trim(),
        baseUrl,
        model,
        enabled,
        decryptionError: null,
      };
    }

    if (record?.encryptedApiKey) {
      try {
        const decrypted = secretBox.decrypt(record.encryptedApiKey, getAadContext(provider));
        return {
          apiKey: decrypted.plaintext,
          baseUrl,
          model,
          enabled,
          decryptionError: null,
        };
      } catch (error) {
        const boxError =
          error instanceof SecretBoxError
            ? error
            : new SecretBoxError(
                'decryption_failed',
                `Unable to decrypt stored API key for provider "${provider}".`,
                503,
                error,
              );
        return {
          apiKey: undefined,
          baseUrl,
          model,
          enabled,
          decryptionError: boxError,
        };
      }
    }

    return {
      apiKey: getEnvProviderApiKey(options.env, provider),
      baseUrl,
      model,
      enabled,
      decryptionError: null,
    };
  };

  return {
    async getSettings(): Promise<AiProvidersSettingsResponse> {
      const dbHealth = await checkDb();
      let repo: AiProviderSettingsRepository | null = null;
      let storedList: StoredAiProviderRecord[] = [];
      let activeProvider: AiProviderId = normalizeProviderIdFromEnv(options.env.AI_PROVIDER);
      let activeProviderSource: 'database' | 'environment' | 'default' =
        activeProvider === 'mock' ? 'default' : 'environment';

      if (dbHealth.status === 'connected' || options.repository !== undefined) {
        try {
          repo = await tryResolveRepository();
          if (repo) {
            storedList = await repo.listProviderSettings();
            const resolvedActive = await resolveStoredActiveProvider(repo);
            activeProvider = resolvedActive.activeProvider;
            activeProviderSource = resolvedActive.activeProviderSource;
          }
        } catch {
          // If schema or transient query failed despite ping, surface safe metadata honestly
        }
      }

      const byProvider = new Map(storedList.map((row) => [row.provider, row]));

      return {
        activeProvider,
        activeProviderSource,
        persistence: {
          status:
            options.repository !== undefined && options.repository !== null
              ? 'connected'
              : dbHealth.status,
          persistent:
            options.repository !== undefined && options.repository !== null
              ? true
              : dbHealth.status === 'connected',
          message: dbHealth.message,
        },
        encryption: secretBox.getStatus(),
        providers: CONFIGURABLE_PROVIDERS.map((provider) =>
          buildProviderSummary(provider, byProvider.get(provider), activeProvider),
        ),
      };
    },

    async saveProviderConfig(
      provider: ConfigurableAiProviderId,
      input: SaveAiProviderConfigRequest,
    ): Promise<SaveAiProviderConfigResponse> {
      return withRepository(async (repo) => {
        let encryptedApiKey: string | null | undefined = undefined;
        let encryptionKeyId: string | null | undefined = undefined;

        if (input.clearApiKey) {
          encryptedApiKey = null;
          encryptionKeyId = null;
        } else if (input.apiKey) {
          try {
            const encrypted = secretBox.encrypt(input.apiKey, getAadContext(provider));
            encryptedApiKey = encrypted.ciphertext;
            encryptionKeyId = encrypted.keyId;
          } catch (error) {
            if (error instanceof SecretBoxError) {
              throw new AiSettingsServiceError({
                code: error.code,
                message: error.message,
                statusCode: error.statusCode,
                cause: error,
              });
            }
            throw error;
          }
        }

        const saved = await repo.upsertProviderSetting({
          provider,
          enabled: input.enabled,
          model: input.model,
          baseUrl: input.baseUrl,
          encryptedApiKey,
          encryptionKeyId,
        });

        const { activeProvider } = await resolveStoredActiveProvider(repo);
        return {
          provider: buildProviderSummary(provider, saved, activeProvider),
          activeProvider,
        };
      });
    },

    async deleteProviderConfig(
      provider: ConfigurableAiProviderId,
    ): Promise<DeleteAiProviderConfigResponse> {
      return withRepository(async (repo) => {
        const deleted = await repo.deleteProviderSetting(provider);
        const { activeProvider } = await resolveStoredActiveProvider(repo);
        return {
          deleted,
          provider,
          summary: buildProviderSummary(provider, undefined, activeProvider),
          activeProvider,
        };
      });
    },

    async selectActiveProvider(
      provider: AiProviderId,
    ): Promise<SelectActiveAiProviderResponse> {
      return withRepository(async (repo) => {
        await repo.setActiveProvider(provider);
        return {
          activeProvider: provider,
          activeProviderSource: 'database',
        };
      });
    },

    async testProviderConnection(
      provider: AiProviderId,
      overrides?: TestAiProviderRequest,
      signal?: AbortSignal,
    ): Promise<TestAiProviderResponse> {
      const startedAt = Date.now();

      if (provider === 'mock') {
        const mockModel = overrides?.model?.trim() || DEFAULT_PROVIDER_MODELS.mock;
        return {
          provider: 'mock',
          success: true,
          latencyMs: Math.max(0, Date.now() - startedAt),
          model: mockModel,
          message: 'Deterministic mock AI adapter is ready.',
          errorCode: null,
        };
      }

      let record: StoredAiProviderRecord | null = null;
      let repo: AiProviderSettingsRepository | null = null;
      try {
        repo = await tryResolveRepository();
        if (repo) {
          record = await repo.getProviderSetting(provider);
        }
      } catch {
        // Proceed with env/overrides if DB is unavailable; record won't persist test metadata
      }

      const resolved = resolveCredentialsForProvider(provider, record, overrides);

      if (resolved.decryptionError) {
        const msg = redactSecrets(resolved.decryptionError.message);
        if (repo && record) {
          await repo
            .updateTestResult({
              provider,
              lastTestedAt: new Date(),
              lastTestStatus: 'failed',
              lastTestMessage: msg,
            })
            .catch(() => {});
        }
        return {
          provider,
          success: false,
          latencyMs: Math.max(0, Date.now() - startedAt),
          model: resolved.model,
          message: msg,
          errorCode: resolved.decryptionError.code,
        };
      }

      if (!resolved.enabled && !overrides) {
        const msg = `Provider "${provider}" is currently disabled in Settings.`;
        if (repo && record) {
          await repo
            .updateTestResult({
              provider,
              lastTestedAt: new Date(),
              lastTestStatus: 'failed',
              lastTestMessage: msg,
            })
            .catch(() => {});
        }
        return {
          provider,
          success: false,
          latencyMs: Math.max(0, Date.now() - startedAt),
          model: resolved.model,
          message: msg,
          errorCode: 'provider_disabled',
        };
      }

      const effectiveEnv = buildEffectiveEnvForProvider({
        baseEnv: options.env,
        provider,
        model: resolved.model,
        baseUrl: resolved.baseUrl,
        apiKey: resolved.apiKey,
      });

      const boundedTimeoutMs = Math.min(options.env.AI_TIMEOUT_MS, 12_000);

      try {
        const gateway = createAiGateway({ env: effectiveEnv, registry });
        const result = await gateway.generate({
          messages: [{ role: 'user', content: 'Respond with OK.' }],
          maxTokens: 16,
          timeoutMs: boundedTimeoutMs,
          signal,
        });

        const successMessage = `Connected to "${provider}" using model "${result.model}".`;
        if (repo && record) {
          await repo
            .updateTestResult({
              provider,
              lastTestedAt: new Date(),
              lastTestStatus: 'ok',
              lastTestMessage: successMessage,
            })
            .catch(() => {});
        }

        return {
          provider,
          success: true,
          latencyMs: Math.max(0, Date.now() - startedAt),
          model: result.model,
          message: successMessage,
          errorCode: null,
        };
      } catch (error) {
        const rawMessage =
          error instanceof AiGatewayError
            ? error.message
            : error instanceof Error
              ? error.message
              : `Connection test failed for provider "${provider}".`;
        const safeMessage = redactSecrets(rawMessage, [resolved.apiKey, overrides?.apiKey]);
        const errorCode =
          error instanceof AiGatewayError ? error.code : 'provider_error';

        if (repo && record) {
          await repo
            .updateTestResult({
              provider,
              lastTestedAt: new Date(),
              lastTestStatus: 'failed',
              lastTestMessage: safeMessage,
            })
            .catch(() => {});
        }

        return {
          provider,
          success: false,
          latencyMs: Math.max(0, Date.now() - startedAt),
          model: resolved.model,
          message: safeMessage,
          errorCode,
        };
      }
    },

    async rotateEncryptionKeys(): Promise<RotateEncryptionKeysResponse> {
      const status = secretBox.getStatus();
      if (!status.configured || !status.valid || !status.keyId) {
        throw new AiSettingsServiceError({
          code: status.configured ? 'encryption_key_invalid' : 'encryption_key_missing',
          message: status.message,
          statusCode: 503,
        });
      }

      return withRepository(async (repo) => {
        const records = await repo.listProviderSettings();
        let rotatedCount = 0;

        for (const record of records) {
          if (!record.encryptedApiKey) {
            continue;
          }

          try {
            const aad = getAadContext(record.provider);
            const decrypted = secretBox.decrypt(record.encryptedApiKey, aad);
            if (!decrypted.needsRotation && record.encryptionKeyId === status.keyId) {
              continue;
            }
            const reEncrypted = secretBox.encrypt(decrypted.plaintext, aad);
            await repo.upsertProviderSetting({
              provider: record.provider,
              encryptedApiKey: reEncrypted.ciphertext,
              encryptionKeyId: reEncrypted.keyId,
            });
            rotatedCount += 1;
          } catch (error) {
            if (error instanceof SecretBoxError) {
              throw new AiSettingsServiceError({
                code: error.code,
                message: error.message,
                statusCode: error.statusCode,
                cause: error,
              });
            }
            throw error;
          }
        }

        return {
          rotatedCount,
          activeKeyId: status.keyId!,
        };
      });
    },

    async resolveRuntimeAiEnvironment(): Promise<ResolvedRuntimeAiEnvironment> {
      let repo: AiProviderSettingsRepository | null = null;
      try {
        repo = await tryResolveRepository();
      } catch {
        repo = null;
      }

      const { activeProvider, activeProviderSource } = await resolveStoredActiveProvider(repo);

      if (activeProvider === 'mock') {
        const mockModel = options.env.AI_DEFAULT_MODEL ?? DEFAULT_PROVIDER_MODELS.mock;
        return {
          env: buildEffectiveEnvForProvider({
            baseEnv: options.env,
            provider: 'mock',
            model: mockModel,
          }),
          activeProvider: 'mock',
          activeProviderSource,
          effectiveModel: mockModel,
          configurationError: null,
        };
      }

      let record: StoredAiProviderRecord | null = null;
      if (repo) {
        try {
          record = await repo.getProviderSetting(activeProvider);
        } catch {
          record = null;
        }
      }

      const resolved = resolveCredentialsForProvider(activeProvider, record);

      if (!resolved.enabled) {
        return {
          env: buildEffectiveEnvForProvider({
            baseEnv: options.env,
            provider: activeProvider,
            model: resolved.model,
            baseUrl: resolved.baseUrl,
            apiKey: undefined,
          }),
          activeProvider,
          activeProviderSource,
          effectiveModel: resolved.model,
          configurationError: new AiGatewayError({
            code: 'configuration_error',
            message: `Selected AI provider "${activeProvider}" is disabled in Settings. Enable it or select another configured provider.`,
            provider: activeProvider,
          }),
        };
      }

      if (resolved.decryptionError) {
        return {
          env: buildEffectiveEnvForProvider({
            baseEnv: options.env,
            provider: activeProvider,
            model: resolved.model,
            baseUrl: resolved.baseUrl,
            apiKey: undefined,
          }),
          activeProvider,
          activeProviderSource,
          effectiveModel: resolved.model,
          configurationError: new AiGatewayError({
            code: 'configuration_error',
            message: resolved.decryptionError.message,
            provider: activeProvider,
            cause: resolved.decryptionError,
          }),
        };
      }

      const effectiveEnv = buildEffectiveEnvForProvider({
        baseEnv: options.env,
        provider: activeProvider,
        model: resolved.model,
        baseUrl: resolved.baseUrl,
        apiKey: resolved.apiKey,
      });

      let configurationError: AiGatewayError | null = null;
      try {
        registry.resolve(activeProvider, effectiveEnv);
      } catch (error) {
        configurationError =
          error instanceof AiGatewayError
            ? error
            : new AiGatewayError({
                code: 'configuration_error',
                message: `AI provider "${activeProvider}" is not properly configured.`,
                provider: activeProvider,
                cause: error,
              });
      }

      return {
        env: effectiveEnv,
        activeProvider,
        activeProviderSource,
        effectiveModel: resolved.model,
        configurationError,
      };
    },
  };
}
