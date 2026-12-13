import { AiGatewayError } from '../errors.ts';
import type {
  AiAdapterRequest,
  AiAdapterResponse,
  AiAdapterStreamChunk,
  AiProviderAdapter,
} from '../types.ts';

export type FetchLike = typeof fetch;

export interface OpenAiCompatibleAdapterOptions {
  id: string;
  defaultModel: string;
  baseUrl: string;
  apiKey?: string;
  requireApiKey?: boolean;
  fetchImpl?: FetchLike;
}

function mapHttpStatusToError(
  status: number,
  provider: string,
  errorDetail: string,
): AiGatewayError {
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
      message: errorDetail || `AI provider "${provider}" rejected the request payload.`,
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
    message: errorDetail || `AI provider "${provider}" returned HTTP ${status}.`,
    provider,
  });
}

async function readSafeErrorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) {
      return '';
    }
    const parsed = JSON.parse(text) as { error?: { message?: unknown }; message?: unknown };
    if (typeof parsed?.error?.message === 'string' && parsed.error.message.trim()) {
      return parsed.error.message.trim().slice(0, 240);
    }
    if (typeof parsed?.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim().slice(0, 240);
    }
    return '';
  } catch {
    return '';
  }
}

function buildMessagesPayload(request: AiAdapterRequest): Array<{ role: string; content: string }> {
  const payload: Array<{ role: string; content: string }> = [];
  if (request.systemPrompt) {
    payload.push({ role: 'system', content: request.systemPrompt });
  }
  for (const message of request.messages) {
    payload.push({ role: message.role, content: message.content });
  }
  return payload;
}

function mapFinishReason(rawReason: unknown): 'stop' | 'length' {
  if (rawReason === 'length') {
    return 'length';
  }
  return 'stop';
}

export function createOpenAiCompatibleAdapter(
  options: OpenAiCompatibleAdapterOptions,
): AiProviderAdapter {
  const fetchFn = options.fetchImpl ?? fetch;
  const normalizedBaseUrl = options.baseUrl.replace(/\/+$/, '');

  if (options.requireApiKey && !options.apiKey) {
    throw new AiGatewayError({
      code: 'configuration_error',
      message: `API key environment variable is required for AI provider "${options.id}".`,
      provider: options.id,
    });
  }

  const buildHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.apiKey) {
      headers.Authorization = `Bearer ${options.apiKey}`;
    }
    return headers;
  };

  return {
    id: options.id,
    defaultModel: options.defaultModel,
    capabilities: {
      streaming: true,
      systemPrompt: true,
      supportsModelOverride: true,
    },

    async generate(request: AiAdapterRequest): Promise<AiAdapterResponse> {
      let response: Response;
      try {
        response = await fetchFn(`${normalizedBaseUrl}/chat/completions`, {
          method: 'POST',
          headers: buildHeaders(),
          signal: request.signal,
          body: JSON.stringify({
            model: request.model,
            messages: buildMessagesPayload(request),
            ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
            ...(request.maxTokens !== undefined ? { max_tokens: request.maxTokens } : {}),
            stream: false,
          }),
        });
      } catch (error) {
        if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
          throw error;
        }
        throw new AiGatewayError({
          code: 'provider_unavailable',
          message: `Unable to reach AI provider "${options.id}".`,
          provider: options.id,
          cause: error,
        });
      }

      if (!response.ok) {
        const detail = await readSafeErrorMessage(response);
        throw mapHttpStatusToError(response.status, options.id, detail);
      }

      const body = (await response.json()) as {
        id?: string;
        model?: string;
        choices?: Array<{
          message?: { content?: string | null };
          finish_reason?: string | null;
        }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const content = body.choices?.[0]?.message?.content;
      if (typeof content !== 'string') {
        throw new AiGatewayError({
          code: 'provider_error',
          message: `AI provider "${options.id}" returned an unexpected response structure.`,
          provider: options.id,
        });
      }

      return {
        id: body.id,
        model: body.model ?? request.model,
        content,
        finishReason: mapFinishReason(body.choices?.[0]?.finish_reason),
        ...(body.usage
          ? {
              usage: {
                inputTokens: body.usage.prompt_tokens,
                outputTokens: body.usage.completion_tokens,
                totalTokens: body.usage.total_tokens,
              },
            }
          : {}),
      };
    },

    async *stream(request: AiAdapterRequest): AsyncIterable<AiAdapterStreamChunk> {
      let response: Response;
      try {
        response = await fetchFn(`${normalizedBaseUrl}/chat/completions`, {
          method: 'POST',
          headers: buildHeaders(),
          signal: request.signal,
          body: JSON.stringify({
            model: request.model,
            messages: buildMessagesPayload(request),
            ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
            ...(request.maxTokens !== undefined ? { max_tokens: request.maxTokens } : {}),
            stream: true,
          }),
        });
      } catch (error) {
        if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
          throw error;
        }
        throw new AiGatewayError({
          code: 'provider_unavailable',
          message: `Unable to reach AI provider "${options.id}".`,
          provider: options.id,
          cause: error,
        });
      }

      if (!response.ok) {
        const detail = await readSafeErrorMessage(response);
        throw mapHttpStatusToError(response.status, options.id, detail);
      }

      if (!response.body) {
        throw new AiGatewayError({
          code: 'provider_error',
          message: `AI provider "${options.id}" did not return a readable stream.`,
          provider: options.id,
        });
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finishReason: 'stop' | 'length' = 'stop';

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
            if (data === '[DONE]') {
              yield { finishReason };
              return;
            }

            let parsed: {
              choices?: Array<{
                delta?: { content?: string | null };
                finish_reason?: string | null;
              }>;
              usage?: {
                prompt_tokens?: number;
                completion_tokens?: number;
                total_tokens?: number;
              };
            };

            try {
              parsed = JSON.parse(data);
            } catch {
              continue;
            }

            const choice = parsed.choices?.[0];
            if (choice?.delta?.content) {
              yield { text: choice.delta.content };
            }
            if (choice?.finish_reason) {
              finishReason = mapFinishReason(choice.finish_reason);
            }
            if (parsed.usage) {
              yield {
                usage: {
                  inputTokens: parsed.usage.prompt_tokens,
                  outputTokens: parsed.usage.completion_tokens,
                  totalTokens: parsed.usage.total_tokens,
                },
              };
            }
          }
        }

        yield { finishReason };
      } finally {
        await reader.cancel().catch(() => {});
      }
    },
  };
}
