export {
  AI_GATEWAY_ERROR_CODES,
  AiGatewayError,
  normalizeAiGatewayError,
  type AiGatewayErrorCode,
  type AiGatewayErrorOptions,
  type ErrorNormalizationContext,
  type NormalizedAiErrorPayload,
} from './errors.ts';

export { createAiGateway, type CreateAiGatewayOptions } from './gateway.ts';

export {
  AiProviderRegistry,
  createBuiltInAiProviderRegistry,
  createDefaultAiProviderRegistry,
  type AiProviderFactory,
  type AiProviderRegistryOptions,
} from './registry.ts';

export { createMockAiAdapter, type MockAiProviderOptions } from './adapters/mock.ts';
export {
  buildGeminiModelPath,
  createGeminiRestAdapter,
  DEFAULT_GEMINI_BASE_URL,
  evaluateGeminiModelCompatibility,
  listGeminiModels,
  mapGeminiErrorPayload,
  normalizeGeminiBaseUrl,
  type GeminiRestAdapterOptions,
  type ListGeminiModelsOptions,
  type ListGeminiModelsResult,
} from './adapters/gemini.ts';
export {
  createOpenAiCompatibleAdapter,
  type FetchLike,
  type OpenAiCompatibleAdapterOptions,
} from './adapters/openai-compatible.ts';

export {
  AiGatewayRequestSchema,
  AiMessageSchema,
  AiRoleSchema,
  validateAiGatewayRequest,
  type ValidatedAiGatewayInput,
} from './validation.ts';

export type {
  AiAdapterRequest,
  AiAdapterResponse,
  AiAdapterStreamChunk,
  AiFinishReason,
  AiGateway,
  AiGatewayRequest,
  AiGatewayResponse,
  AiMessage,
  AiProviderAdapter,
  AiProviderCapabilities,
  AiProviderSummary,
  AiRole,
  AiStreamEvent,
  AiUsage,
} from './types.ts';
