import type { AiProviderModelInfo } from '@ois/contracts';
import { redactSecrets } from '../../security/secretBox.ts';
import { AiGatewayError } from '../errors.ts';
import type {
  AiAdapterRequest,
  AiAdapterResponse,
  AiAdapterStreamChunk,
  AiProviderAdapter,
} from '../types.ts';
import type { FetchLike } from './openai-compatible.ts';

export const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export interface GeminiRestAdapterOptions {
  id?: string;
  defaultModel?: string;
  baseUrl?: string;
  apiKey?: string;
  fetchImpl?: FetchLike;
}

export interface ListGeminiModelsOptions {
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ListGeminiModelsResult {
  models: AiProviderModelInfo[];
  fetchedAt: string;
  compatibleCount: number;
  totalCount: number;
}

interface GeminiContentPart {
  text?: string;
  thought?: boolean;
}

interface GeminiErrorDetailItem {
  '@type'?: string;
  reason?: string;
  domain?: string;
  metadata?: Record<string, unknown>;
}

interface GeminiApiErrorBody {
  code?: number;
  message?: unknown;
  status?: unknown;
  details?: GeminiErrorDetailItem[];
}

interface GeminiResponsePayload {
  error?: GeminiApiErrorBody;
  promptFeedback?: {
    blockReason?: string;
    blockReasonMessage?: string;
  };
  candidates?: Array<{
    content?: { parts?: GeminiContentPart[] };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

interface RawGeminiModelEntry {
  name?: unknown;
  displayName?: unknown;
  description?: unknown;
  supportedGenerationMethods?: unknown;
  inputTokenLimit?: unknown;
  outputTokenLimit?: unknown;
}

interface RawGeminiModelsListResponse {
  models?: unknown;
  nextPageToken?: unknown;
  error?: GeminiApiErrorBody;
}

const SAFETY_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'PROHIBITED_CONTENT',
  'SPII',
  'BLOCKLIST',
  'IMAGE_SAFETY',
]);

export function normalizeGeminiBaseUrl(rawBaseUrl?: string): string {
  const trimmed = rawBaseUrl?.trim().replace(/\/+$/, '') ?? '';
  if (!trimmed) {
    return DEFAULT_GEMINI_BASE_URL;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'generativelanguage.googleapis.com') {
      if (parsed.pathname === '' || parsed.pathname === '/') {
        return `${trimmed}/v1beta`;
      }
      if (parsed.pathname === '/v1beta/models') {
        return `${parsed.origin}/v1beta`;
      }
      if (parsed.pathname === '/v1/models') {
        return `${parsed.origin}/v1`;
      }
    }
  } catch {
    // Keep provided string if URL parsing fails; validation catches invalid URLs earlier
  }

  return trimmed;
}

export function buildGeminiModelPath(model: string): string {
  const trimmed = model.trim();
  const bareId = trimmed.replace(/^models\//, '');
  return `models/${encodeURIComponent(bareId)}`;
}

function isAbortOrTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')
  );
}

function parseGeminiApiErrorFields(rawBody: string): {
  message: string;
  statusText: string;
  reasons: string[];
  httpCode?: number;
} {
  try {
    const parsed = JSON.parse(rawBody) as { error?: GeminiApiErrorBody };
    const err = parsed?.error;
    if (!err) {
      return { message: '', statusText: '', reasons: [] };
    }
    const message = typeof err.message === 'string' ? err.message.trim().slice(0, 320) : '';
    const statusText = typeof err.status === 'string' ? err.status.trim().toUpperCase() : '';
    const reasons = Array.isArray(err.details)
      ? err.details
          .map((item) => (typeof item?.reason === 'string' ? item.reason.trim().toUpperCase() : ''))
          .filter(Boolean)
      : [];
    const httpCode = typeof err.code === 'number' ? err.code : undefined;
    return { message, statusText, reasons, httpCode };
  } catch {
    return { message: '', statusText: '', reasons: [] };
  }
}

export function mapGeminiErrorPayload(params: {
  httpStatus: number;
  rawBody?: string;
  errorObject?: GeminiApiErrorBody;
  provider: string;
  secretsToRedact?: Array<string | undefined>;
}): AiGatewayError {
  const parsed = params.errorObject
    ? {
        message:
          typeof params.errorObject.message === 'string'
            ? params.errorObject.message.trim().slice(0, 320)
            : '',
        statusText:
          typeof params.errorObject.status === 'string'
            ? params.errorObject.status.trim().toUpperCase()
            : '',
        reasons: Array.isArray(params.errorObject.details)
          ? params.errorObject.details
              .map((item) =>
                typeof item?.reason === 'string' ? item.reason.trim().toUpperCase() : '',
              )
              .filter(Boolean)
          : [],
        httpCode:
          typeof params.errorObject.code === 'number' ? params.errorObject.code : undefined,
      }
    : parseGeminiApiErrorFields(params.rawBody ?? '');

  const status = parsed.httpCode ?? params.httpStatus;
  const safeDetail = redactSecrets(parsed.message, params.secretsToRedact ?? []);
  const lowerDetail = safeDetail.toLowerCase();
  const reasonSet = new Set(parsed.reasons);

  const isInvalidKey =
    status === 401 ||
    parsed.statusText === 'UNAUTHENTICATED' ||
    reasonSet.has('API_KEY_INVALID') ||
    reasonSet.has('API_KEY_EXPIRED') ||
    lowerDetail.includes('api key not valid') ||
    lowerDetail.includes('api_key_invalid') ||
    lowerDetail.includes('invalid api key') ||
    lowerDetail.includes('api key expired');

  if (isInvalidKey) {
    return new AiGatewayError({
      code: 'authentication_error',
      message:
        safeDetail ||
        `Authentication failed for AI provider "${params.provider}". Verify your Gemini API key.`,
      provider: params.provider,
    });
  }

  if (
    lowerDetail.includes('not supported for generatecontent') ||
    lowerDetail.includes('not supported for streamgeneratecontent') ||
    lowerDetail.includes('unsupported method') ||
    (lowerDetail.includes('does not support') && lowerDetail.includes('model'))
  ) {
    return new AiGatewayError({
      code: 'model_not_supported',
      message:
        safeDetail ||
        `Selected Gemini model does not support text generation or streaming.`,
      provider: params.provider,
    });
  }

  if (status === 403 || parsed.statusText === 'PERMISSION_DENIED') {
    return new AiGatewayError({
      code: 'permission_denied',
      message:
        safeDetail ||
        `Permission denied by Google Gemini. Check API enablement and billing permissions for this key.`,
      provider: params.provider,
    });
  }

  if (status === 404 || parsed.statusText === 'NOT_FOUND') {
    return new AiGatewayError({
      code: 'model_not_found',
      message:
        safeDetail || `Requested Gemini model or endpoint was not found.`,
      provider: params.provider,
    });
  }

  if (status === 429 || parsed.statusText === 'RESOURCE_EXHAUSTED') {
    const isQuota =
      reasonSet.has('QUOTA_EXCEEDED') ||
      lowerDetail.includes('quota') ||
      lowerDetail.includes('billing') ||
      lowerDetail.includes('free_tier') ||
      lowerDetail.includes('daily limit');

    if (isQuota) {
      return new AiGatewayError({
        code: 'quota_exceeded',
        message:
          safeDetail ||
          `Google Gemini API quota exceeded. Check project billing or quota limits.`,
        provider: params.provider,
      });
    }

    return new AiGatewayError({
      code: 'rate_limited',
      message:
        safeDetail ||
        `Google Gemini rate limit exceeded. Please retry shortly.`,
      provider: params.provider,
    });
  }

  if (status === 400 || status === 422 || parsed.statusText === 'INVALID_ARGUMENT') {
    return new AiGatewayError({
      code: 'invalid_request',
      message: safeDetail || `AI provider "${params.provider}" rejected the request payload.`,
      provider: params.provider,
    });
  }

  if (status >= 500) {
    return new AiGatewayError({
      code: 'provider_unavailable',
      message: `AI provider "${params.provider}" is temporarily unavailable (HTTP ${status}).`,
      provider: params.provider,
    });
  }

  return new AiGatewayError({
    code: 'provider_error',
    message: safeDetail || `AI provider "${params.provider}" returned HTTP ${status}.`,
    provider: params.provider,
  });
}

async function readGeminiHttpError(
  response: Response,
  provider: string,
  secretsToRedact: Array<string | undefined>,
): Promise<AiGatewayError> {
  let rawBody = '';
  try {
    rawBody = await response.text();
  } catch {
    rawBody = '';
  }

  return mapGeminiErrorPayload({
    httpStatus: response.status,
    rawBody,
    provider,
    secretsToRedact,
  });
}

export function evaluateGeminiModelCompatibility(
  modelId: string,
  supportedMethods: readonly string[],
): { compatible: boolean; reason: string | null } {
  const hasGenerateContent = supportedMethods.includes('generateContent');
  if (!hasGenerateContent) {
    return {
      compatible: false,
      reason: 'Does not support generateContent text generation.',
    };
  }

  if (
    /(^|\/)(imagen|veo|embedding|text-embedding|aqa)|-(tts|image-generation|image|native-audio)(-|$)/i.test(
      modelId,
    )
  ) {
    return {
      compatible: false,
      reason: 'Specialized non-text model is not compatible with Chief AI text chat.',
    };
  }

  return {
    compatible: true,
    reason: null,
  };
}

export async function listGeminiModels(
  options: ListGeminiModelsOptions = {},
): Promise<ListGeminiModelsResult> {
  const apiKey = options.apiKey?.trim();
  const provider = 'gemini';

  if (!apiKey) {
    throw new AiGatewayError({
      code: 'api_key_missing',
      message: 'Save your Gemini API key before loading available models.',
      provider,
    });
  }

  const baseUrl = normalizeGeminiBaseUrl(options.baseUrl);
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12_000;

  const timeoutController = new AbortController();
  const timer = setTimeout(() => {
    timeoutController.abort(new DOMException('Gemini model discovery timed out.', 'TimeoutError'));
  }, timeoutMs);

  const onExternalAbort = (): void => {
    timeoutController.abort(options.signal?.reason ?? new DOMException('Request aborted.', 'AbortError'));
  };

  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw new AiGatewayError({
        code: 'aborted',
        message: 'Gemini model discovery was cancelled.',
        provider,
      });
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const collected = new Map<string, AiProviderModelInfo>();
    let pageToken: string | undefined;
    let pageCount = 0;

    do {
      pageCount += 1;
      const endpoint = pageToken
        ? `${baseUrl}/models?pageToken=${encodeURIComponent(pageToken)}`
        : `${baseUrl}/models`;

      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: timeoutController.signal,
        });
      } catch (error) {
        if (options.signal?.aborted) {
          throw new AiGatewayError({
            code: 'aborted',
            message: 'Gemini model discovery was cancelled.',
            provider,
            cause: error,
          });
        }
        if (
          timeoutController.signal.aborted ||
          (error instanceof Error && error.name === 'TimeoutError')
        ) {
          throw new AiGatewayError({
            code: 'timeout',
            message: 'Timed out while retrieving models from Google Gemini.',
            provider,
            cause: error,
          });
        }
        if (isAbortOrTimeoutError(error)) {
          throw new AiGatewayError({
            code: 'aborted',
            message: 'Gemini model discovery was cancelled.',
            provider,
            cause: error,
          });
        }
        throw new AiGatewayError({
          code: 'provider_unavailable',
          message: 'Unable to reach Google Gemini API to retrieve available models.',
          provider,
          cause: error,
        });
      }

      if (!response.ok) {
        throw await readGeminiHttpError(response, provider, [apiKey]);
      }

      let rawText = '';
      let payload: RawGeminiModelsListResponse;
      try {
        rawText = await response.text();
        payload = JSON.parse(rawText) as RawGeminiModelsListResponse;
      } catch (error) {
        if (options.signal?.aborted) {
          throw new AiGatewayError({
            code: 'aborted',
            message: 'Gemini model discovery was cancelled.',
            provider,
            cause: error,
          });
        }
        if (
          timeoutController.signal.aborted ||
          (error instanceof Error && error.name === 'TimeoutError')
        ) {
          throw new AiGatewayError({
            code: 'timeout',
            message: 'Timed out while retrieving models from Google Gemini.',
            provider,
            cause: error,
          });
        }
        if (isAbortOrTimeoutError(error)) {
          throw new AiGatewayError({
            code: 'aborted',
            message: 'Gemini model discovery was cancelled.',
            provider,
            cause: error,
          });
        }
        throw new AiGatewayError({
          code: 'provider_error',
          message: 'Google Gemini returned malformed JSON while listing models.',
          provider,
          cause: error,
        });
      }

      if (payload.error) {
        throw mapGeminiErrorPayload({
          httpStatus: response.status,
          errorObject: payload.error,
          provider,
          secretsToRedact: [apiKey],
        });
      }

      if (!Array.isArray(payload.models)) {
        throw new AiGatewayError({
          code: 'provider_error',
          message: 'Google Gemini returned an unexpected model list payload.',
          provider,
        });
      }

      for (const item of payload.models) {
        if (!item || typeof item !== 'object') {
          continue;
        }
        const raw = item as RawGeminiModelEntry;
        const id = typeof raw.name === 'string' ? raw.name.trim() : '';
        if (!id) {
          continue;
        }

        const displayName =
          typeof raw.displayName === 'string' && raw.displayName.trim().length > 0
            ? raw.displayName.trim()
            : id;
        const description =
          typeof raw.description === 'string' && raw.description.trim().length > 0
            ? raw.description.trim()
            : null;
        const supportedMethods = Array.isArray(raw.supportedGenerationMethods)
          ? raw.supportedGenerationMethods
              .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
              .map((m) => m.trim())
          : [];

        const inputTokenLimit =
          typeof raw.inputTokenLimit === 'number' &&
          Number.isFinite(raw.inputTokenLimit) &&
          raw.inputTokenLimit >= 0
            ? Math.trunc(raw.inputTokenLimit)
            : null;
        const outputTokenLimit =
          typeof raw.outputTokenLimit === 'number' &&
          Number.isFinite(raw.outputTokenLimit) &&
          raw.outputTokenLimit >= 0
            ? Math.trunc(raw.outputTokenLimit)
            : null;

        const compatibility = evaluateGeminiModelCompatibility(id, supportedMethods);

        collected.set(id, {
          id,
          displayName,
          description,
          supportedMethods,
          inputTokenLimit,
          outputTokenLimit,
          compatible: compatibility.compatible,
          incompatibilityReason: compatibility.reason,
        });
      }

      pageToken =
        typeof payload.nextPageToken === 'string' && payload.nextPageToken.trim().length > 0
          ? payload.nextPageToken.trim()
          : undefined;
    } while (pageToken && pageCount < 20);

    const models = [...collected.values()].sort((a, b) => {
      if (a.compatible !== b.compatible) {
        return a.compatible ? -1 : 1;
      }
      return a.id.localeCompare(b.id);
    });

    return {
      models,
      fetchedAt: new Date().toISOString(),
      compatibleCount: models.filter((m) => m.compatible).length,
      totalCount: models.length,
    };
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function buildGeminiBody(request: AiAdapterRequest): Record<string, unknown> {
  const systemMessages = request.messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content);
  const combinedSystem = [request.systemPrompt, ...systemMessages].filter(Boolean).join('\n\n');

  const contents = request.messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));

  const generationConfig: Record<string, unknown> = {};
  if (request.temperature !== undefined) {
    generationConfig.temperature = request.temperature;
  }
  if (request.maxTokens !== undefined) {
    generationConfig.maxOutputTokens = request.maxTokens;
  }

  return {
    ...(combinedSystem ? { systemInstruction: { parts: [{ text: combinedSystem }] } } : {}),
    contents,
    ...(Object.keys(generationConfig).length > 0 ? { generationConfig } : {}),
  };
}

function extractTextFromCandidate(payload: GeminiResponsePayload): string {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text as string)
    .join('');
}

function assertPayloadNotBlocked(
  payload: GeminiResponsePayload,
  provider: string,
  hasEmittedText: boolean,
): void {
  if (payload.promptFeedback?.blockReason) {
    throw new AiGatewayError({
      code: 'provider_error',
      message: `Google Gemini blocked the prompt (${payload.promptFeedback.blockReason}).`,
      provider,
    });
  }

  const finishReason = payload.candidates?.[0]?.finishReason;
  if (finishReason && SAFETY_FINISH_REASONS.has(finishReason) && !hasEmittedText) {
    throw new AiGatewayError({
      code: 'provider_error',
      message: `Google Gemini stopped generation due to content policy (${finishReason}).`,
      provider,
    });
  }
}

function mapFinishReason(raw?: string): 'stop' | 'length' {
  if (raw === 'MAX_TOKENS') {
    return 'length';
  }
  return 'stop';
}

export function createGeminiRestAdapter(options: GeminiRestAdapterOptions = {}): AiProviderAdapter {
  const id = options.id ?? 'gemini';
  const defaultModel = options.defaultModel ?? 'gemini-2.5-flash';
  const baseUrl = normalizeGeminiBaseUrl(options.baseUrl);
  const fetchFn = options.fetchImpl ?? fetch;

  if (!options.apiKey?.trim()) {
    throw new AiGatewayError({
      code: 'configuration_error',
      message: 'API key is required for AI provider "gemini".',
      provider: id,
    });
  }

  const apiKey = options.apiKey.trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-goog-api-key': apiKey,
  };

  return {
    id,
    defaultModel,
    capabilities: {
      streaming: true,
      systemPrompt: true,
      supportsModelOverride: true,
    },

    async generate(request: AiAdapterRequest): Promise<AiAdapterResponse> {
      const modelTrimmed = request.model.trim();
      if (!modelTrimmed) {
        throw new AiGatewayError({
          code: 'model_not_found',
          message: 'A valid Gemini model identifier is required.',
          provider: id,
        });
      }

      const modelPath = buildGeminiModelPath(modelTrimmed);
      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/${modelPath}:generateContent`, {
          method: 'POST',
          headers,
          signal: request.signal,
          body: JSON.stringify(buildGeminiBody(request)),
        });
      } catch (error) {
        if (isAbortOrTimeoutError(error)) {
          throw error;
        }
        throw new AiGatewayError({
          code: 'provider_unavailable',
          message: `Unable to reach AI provider "${id}".`,
          provider: id,
          cause: error,
        });
      }

      if (!response.ok) {
        throw await readGeminiHttpError(response, id, [apiKey]);
      }

      let payload: GeminiResponsePayload;
      try {
        const rawText = await response.text();
        payload = JSON.parse(rawText) as GeminiResponsePayload;
      } catch (error) {
        if (isAbortOrTimeoutError(error)) {
          throw error;
        }
        throw new AiGatewayError({
          code: 'provider_error',
          message: `AI provider "${id}" returned malformed JSON.`,
          provider: id,
          cause: error,
        });
      }

      if (payload.error) {
        throw mapGeminiErrorPayload({
          httpStatus: response.status,
          errorObject: payload.error,
          provider: id,
          secretsToRedact: [apiKey],
        });
      }

      const content = extractTextFromCandidate(payload);
      assertPayloadNotBlocked(payload, id, content.length > 0);

      if (content.length === 0) {
        throw new AiGatewayError({
          code: 'provider_error',
          message: `AI provider "${id}" returned an empty response.`,
          provider: id,
        });
      }

      return {
        id: request.requestId,
        model: modelTrimmed,
        content,
        finishReason: mapFinishReason(payload.candidates?.[0]?.finishReason),
        ...(payload.usageMetadata
          ? {
              usage: {
                inputTokens: payload.usageMetadata.promptTokenCount,
                outputTokens: payload.usageMetadata.candidatesTokenCount,
                totalTokens: payload.usageMetadata.totalTokenCount,
              },
            }
          : {}),
      };
    },

    async *stream(request: AiAdapterRequest): AsyncIterable<AiAdapterStreamChunk> {
      const modelTrimmed = request.model.trim();
      if (!modelTrimmed) {
        throw new AiGatewayError({
          code: 'model_not_found',
          message: 'A valid Gemini model identifier is required.',
          provider: id,
        });
      }

      const modelPath = buildGeminiModelPath(modelTrimmed);
      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/${modelPath}:streamGenerateContent?alt=sse`, {
          method: 'POST',
          headers,
          signal: request.signal,
          body: JSON.stringify(buildGeminiBody(request)),
        });
      } catch (error) {
        if (isAbortOrTimeoutError(error)) {
          throw error;
        }
        throw new AiGatewayError({
          code: 'provider_unavailable',
          message: `Unable to reach AI provider "${id}".`,
          provider: id,
          cause: error,
        });
      }

      if (!response.ok) {
        throw await readGeminiHttpError(response, id, [apiKey]);
      }

      if (!response.body) {
        throw new AiGatewayError({
          code: 'provider_error',
          message: `AI provider "${id}" did not return a readable stream.`,
          provider: id,
        });
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let sseDataBuffer = '';
      let nonSseJsonBuffer = '';
      let finishReason: 'stop' | 'length' = 'stop';
      let lastUsage: AiAdapterStreamChunk['usage'] | undefined;
      let emittedTextCount = 0;

      const parsePayloadObject = (
        rawJson: string,
      ): {
        text?: string;
        finish?: string;
        usage?: AiAdapterStreamChunk['usage'];
      } | null => {
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawJson);
        } catch {
          return null;
        }

        const payload: GeminiResponsePayload | undefined = Array.isArray(parsedJson)
          ? (parsedJson[0] as GeminiResponsePayload | undefined)
          : (parsedJson as GeminiResponsePayload | undefined);

        if (!payload || typeof payload !== 'object') {
          return null;
        }

        if (payload.error) {
          throw mapGeminiErrorPayload({
            httpStatus: response.status,
            errorObject: payload.error,
            provider: id,
            secretsToRedact: [apiKey],
          });
        }

        const text = extractTextFromCandidate(payload);
        assertPayloadNotBlocked(payload, id, emittedTextCount > 0 || text.length > 0);

        const usage = payload.usageMetadata
          ? {
              inputTokens: payload.usageMetadata.promptTokenCount,
              outputTokens: payload.usageMetadata.candidatesTokenCount,
              totalTokens: payload.usageMetadata.totalTokenCount,
            }
          : undefined;

        return {
          ...(text.length > 0 ? { text } : {}),
          ...(payload.candidates?.[0]?.finishReason
            ? { finish: payload.candidates[0].finishReason }
            : {}),
          ...(usage ? { usage } : {}),
        };
      };

      const processLine = (
        rawLine: string,
      ): {
        text?: string;
        finish?: string;
        usage?: AiAdapterStreamChunk['usage'];
      } | null => {
        const line = rawLine.trim();
        if (!line) {
          if (sseDataBuffer.length > 0) {
            const flushed = parsePayloadObject(sseDataBuffer);
            sseDataBuffer = '';
            return flushed;
          }
          return null;
        }

        if (line.startsWith('data:')) {
          nonSseJsonBuffer = '';
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') {
            sseDataBuffer = '';
            return null;
          }
          const combined = sseDataBuffer ? `${sseDataBuffer}\n${data}` : data;
          const immediate = parsePayloadObject(combined);
          if (immediate !== null) {
            sseDataBuffer = '';
            return immediate;
          }
          sseDataBuffer = combined;
          return null;
        }

        if (
          line.startsWith('event:') ||
          line.startsWith('id:') ||
          line.startsWith('retry:') ||
          line.startsWith(':')
        ) {
          return null;
        }

        if (nonSseJsonBuffer.length > 0 || line.startsWith('{') || line.startsWith('[')) {
          nonSseJsonBuffer = nonSseJsonBuffer ? `${nonSseJsonBuffer}\n${line}` : line;
          const parsedNonSse = parsePayloadObject(nonSseJsonBuffer);
          if (parsedNonSse !== null) {
            nonSseJsonBuffer = '';
            return parsedNonSse;
          }
        }

        return null;
      };

      try {
        while (true) {
          let readResult: Awaited<ReturnType<typeof reader.read>>;
          try {
            readResult = await reader.read();
          } catch (error) {
            if (isAbortOrTimeoutError(error)) {
              throw error;
            }
            throw new AiGatewayError({
              code: 'provider_unavailable',
              message: `Stream connection to AI provider "${id}" was interrupted.`,
              provider: id,
              cause: error,
            });
          }

          if (readResult.done) {
            break;
          }

          buffer += decoder.decode(readResult.value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const parsed = processLine(rawLine);
            if (!parsed) {
              continue;
            }
            if (parsed.text) {
              emittedTextCount += 1;
              yield { text: parsed.text };
            }
            if (parsed.finish) {
              finishReason = mapFinishReason(parsed.finish);
            }
            if (parsed.usage) {
              lastUsage = parsed.usage;
            }
          }
        }

        buffer += decoder.decode();
        if (buffer.trim().length > 0) {
          for (const trailingLine of buffer.split(/\r?\n/)) {
            const parsed = processLine(trailingLine);
            if (!parsed) {
              continue;
            }
            if (parsed.text) {
              emittedTextCount += 1;
              yield { text: parsed.text };
            }
            if (parsed.finish) {
              finishReason = mapFinishReason(parsed.finish);
            }
            if (parsed.usage) {
              lastUsage = parsed.usage;
            }
          }
        }

        if (sseDataBuffer.length > 0) {
          const flushed = parsePayloadObject(sseDataBuffer);
          sseDataBuffer = '';
          if (flushed) {
            if (flushed.text) {
              emittedTextCount += 1;
              yield { text: flushed.text };
            }
            if (flushed.finish) {
              finishReason = mapFinishReason(flushed.finish);
            }
            if (flushed.usage) {
              lastUsage = flushed.usage;
            }
          }
        }

        if (nonSseJsonBuffer.length > 0) {
          const flushedNonSse = parsePayloadObject(nonSseJsonBuffer);
          nonSseJsonBuffer = '';
          if (flushedNonSse) {
            if (flushedNonSse.text) {
              emittedTextCount += 1;
              yield { text: flushedNonSse.text };
            }
            if (flushedNonSse.finish) {
              finishReason = mapFinishReason(flushedNonSse.finish);
            }
            if (flushedNonSse.usage) {
              lastUsage = flushedNonSse.usage;
            }
          }
        }

        if (emittedTextCount === 0) {
          throw new AiGatewayError({
            code: 'provider_error',
            message: `AI provider "${id}" stream completed without returning any content.`,
            provider: id,
          });
        }

        yield {
          finishReason,
          ...(lastUsage ? { usage: lastUsage } : {}),
        };
      } finally {
        await reader.cancel().catch(() => {});
      }
    },
  };
}
