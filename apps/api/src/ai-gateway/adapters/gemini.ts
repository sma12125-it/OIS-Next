import { AiGatewayError } from '../errors.ts';
import type {
  AiAdapterRequest,
  AiAdapterResponse,
  AiAdapterStreamChunk,
  AiProviderAdapter,
} from '../types.ts';
import type { FetchLike } from './openai-compatible.ts';

export interface GeminiRestAdapterOptions {
  id?: string;
  defaultModel?: string;
  baseUrl?: string;
  apiKey?: string;
  fetchImpl?: FetchLike;
}

interface GeminiContentPart {
  text?: string;
}

interface GeminiResponsePayload {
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

function mapGeminiHttpError(status: number, detail: string, provider: string): AiGatewayError {
  if (status === 401 || status === 403) {
    return new AiGatewayError({
      code: 'authentication_error',
      message: `Authentication failed for AI provider "${provider}". Verify environment credentials.`,
      provider,
    });
  }
  if (status === 429) {
    return new AiGatewayError({
      code: 'rate_limited',
      message: `AI provider "${provider}" rate limit exceeded. Please retry shortly.`,
      provider,
    });
  }
  if (status === 400 || status === 422) {
    return new AiGatewayError({
      code: 'invalid_request',
      message: detail || `AI provider "${provider}" rejected the request payload.`,
      provider,
    });
  }
  if (status >= 500) {
    return new AiGatewayError({
      code: 'provider_unavailable',
      message: `AI provider "${provider}" is temporarily unavailable (HTTP ${status}).`,
      provider,
    });
  }
  return new AiGatewayError({
    code: 'provider_error',
    message: detail || `AI provider "${provider}" returned HTTP ${status}.`,
    provider,
  });
}

async function readGeminiErrorDetail(response: Response): Promise<string> {
  try {
    const text = await response.text();
    const parsed = JSON.parse(text) as { error?: { message?: unknown } };
    if (typeof parsed?.error?.message === 'string') {
      return parsed.error.message.trim().slice(0, 240);
    }
    return '';
  } catch {
    return '';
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
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('');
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
  const baseUrl = (options.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta').replace(
    /\/+$/,
    '',
  );
  const fetchFn = options.fetchImpl ?? fetch;

  if (!options.apiKey) {
    throw new AiGatewayError({
      code: 'configuration_error',
      message: 'API key environment variable is required for AI provider "gemini".',
      provider: id,
    });
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-goog-api-key': options.apiKey,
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
      const model = encodeURIComponent(request.model);
      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/models/${model}:generateContent`, {
          method: 'POST',
          headers,
          signal: request.signal,
          body: JSON.stringify(buildGeminiBody(request)),
        });
      } catch (error) {
        if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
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
        const detail = await readGeminiErrorDetail(response);
        throw mapGeminiHttpError(response.status, detail, id);
      }

      const payload = (await response.json()) as GeminiResponsePayload;
      const content = extractTextFromCandidate(payload);

      return {
        id: request.requestId,
        model: request.model,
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
      const model = encodeURIComponent(request.model);
      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/models/${model}:streamGenerateContent?alt=sse`, {
          method: 'POST',
          headers,
          signal: request.signal,
          body: JSON.stringify(buildGeminiBody(request)),
        });
      } catch (error) {
        if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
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
        const detail = await readGeminiErrorDetail(response);
        throw mapGeminiHttpError(response.status, detail, id);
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
      let finishReason: 'stop' | 'length' = 'stop';
      let lastUsage: AiAdapterStreamChunk['usage'] | undefined;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || !line.startsWith('data:')) {
              continue;
            }

            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') {
              continue;
            }

            let payload: GeminiResponsePayload;
            try {
              payload = JSON.parse(data) as GeminiResponsePayload;
            } catch {
              continue;
            }

            const text = extractTextFromCandidate(payload);
            if (text.length > 0) {
              yield { text };
            }

            if (payload.candidates?.[0]?.finishReason) {
              finishReason = mapFinishReason(payload.candidates[0].finishReason);
            }

            if (payload.usageMetadata) {
              lastUsage = {
                inputTokens: payload.usageMetadata.promptTokenCount,
                outputTokens: payload.usageMetadata.candidatesTokenCount,
                totalTokens: payload.usageMetadata.totalTokenCount,
              };
            }
          }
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
