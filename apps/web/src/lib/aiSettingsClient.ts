import {
  AiProvidersSettingsResponseSchema,
  ChiefAiApiErrorResponseSchema,
  DeleteAiProviderConfigResponseSchema,
  DiscoverAiProviderModelsResponseSchema,
  RotateEncryptionKeysResponseSchema,
  SaveAiProviderConfigResponseSchema,
  SelectActiveAiProviderResponseSchema,
  TestAiProviderResponseSchema,
  type AiProviderId,
  type AiProvidersSettingsResponse,
  type ConfigurableAiProviderId,
  type DeleteAiProviderConfigResponse,
  type DiscoverAiProviderModelsResponse,
  type RotateEncryptionKeysResponse,
  type SaveAiProviderConfigRequest,
  type SaveAiProviderConfigResponse,
  type SelectActiveAiProviderResponse,
  type TestAiProviderRequest,
  type TestAiProviderResponse,
} from '@ois/contracts';
import { resolveApiUrl } from './apiConfig.ts';

const BASE_PATH = '/api/v1/settings/ai-providers';

export class AiSettingsClientError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(params: {
    code: string;
    message: string;
    statusCode: number;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'AiSettingsClientError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
  }
}

export interface AiSettingsClient {
  fetchSettings(): Promise<AiProvidersSettingsResponse>;
  discoverProviderModels(
    provider: ConfigurableAiProviderId,
    signal?: AbortSignal,
  ): Promise<DiscoverAiProviderModelsResponse>;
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
}

async function parseErrorResponse(response: Response): Promise<AiSettingsClientError> {
  try {
    const raw = await response.json();
    const parsed = ChiefAiApiErrorResponseSchema.safeParse(raw);
    if (parsed.success) {
      return new AiSettingsClientError({
        code: parsed.data.code,
        message: parsed.data.message,
        statusCode: response.status,
        retryable: parsed.data.retryable ?? false,
      });
    }
  } catch {
    // Fallback below
  }

  return new AiSettingsClientError({
    code: 'request_failed',
    message: `Request failed with HTTP ${response.status}.`,
    statusCode: response.status,
    retryable: response.status >= 500,
  });
}

async function requestJson<T>(
  url: string,
  init: RequestInit,
  parser: { parse: (data: unknown) => T },
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const json: unknown = await response.json();
  return parser.parse(json);
}

export function createAiSettingsClient(
  basePath: string = resolveApiUrl(BASE_PATH),
): AiSettingsClient {
  return {
    async fetchSettings(): Promise<AiProvidersSettingsResponse> {
      return requestJson(basePath, { method: 'GET' }, AiProvidersSettingsResponseSchema);
    },

    async discoverProviderModels(
      provider: ConfigurableAiProviderId,
      signal?: AbortSignal,
    ): Promise<DiscoverAiProviderModelsResponse> {
      return requestJson(
        `${basePath}/${encodeURIComponent(provider)}/models`,
        { method: 'GET', signal },
        DiscoverAiProviderModelsResponseSchema,
      );
    },

    async saveProviderConfig(
      provider: ConfigurableAiProviderId,
      input: SaveAiProviderConfigRequest,
    ): Promise<SaveAiProviderConfigResponse> {
      return requestJson(
        `${basePath}/${encodeURIComponent(provider)}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
        SaveAiProviderConfigResponseSchema,
      );
    },

    async deleteProviderConfig(
      provider: ConfigurableAiProviderId,
    ): Promise<DeleteAiProviderConfigResponse> {
      return requestJson(
        `${basePath}/${encodeURIComponent(provider)}`,
        { method: 'DELETE' },
        DeleteAiProviderConfigResponseSchema,
      );
    },

    async selectActiveProvider(provider: AiProviderId): Promise<SelectActiveAiProviderResponse> {
      return requestJson(
        `${basePath}/active`,
        {
          method: 'PUT',
          body: JSON.stringify({ provider }),
        },
        SelectActiveAiProviderResponseSchema,
      );
    },

    async testProviderConnection(
      provider: AiProviderId,
      overrides?: TestAiProviderRequest,
      signal?: AbortSignal,
    ): Promise<TestAiProviderResponse> {
      return requestJson(
        `${basePath}/${encodeURIComponent(provider)}/test`,
        {
          method: 'POST',
          body: JSON.stringify(overrides ?? {}),
          signal,
        },
        TestAiProviderResponseSchema,
      );
    },

    async rotateEncryptionKeys(): Promise<RotateEncryptionKeysResponse> {
      return requestJson(
        `${basePath}/rotate-keys`,
        { method: 'POST' },
        RotateEncryptionKeysResponseSchema,
      );
    },
  };
}

export const defaultAiSettingsClient = createAiSettingsClient();
