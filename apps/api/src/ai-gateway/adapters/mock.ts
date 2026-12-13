import { AiGatewayError } from '../errors.ts';
import type {
  AiAdapterRequest,
  AiAdapterResponse,
  AiAdapterStreamChunk,
  AiFinishReason,
  AiProviderAdapter,
  AiProviderCapabilities,
} from '../types.ts';

export interface MockAiProviderOptions {
  id?: string;
  defaultModel?: string;
  capabilities?: Partial<AiProviderCapabilities>;
  responsePrefix?: string;
  fixedResponse?: string;
  streamChunks?: string[];
  delayMs?: number;
  chunkDelayMs?: number;
  finishReason?: AiFinishReason;
  failWith?: unknown;
  failAfterChunks?: number;
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return signal.aborted ? Promise.reject(createAbortError(signal)) : Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError(signal));
      return;
    }

    const onAbort = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      reject(createAbortError(signal));
    };

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function createAbortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) {
    return signal.reason;
  }

  const error = new Error('Operation was aborted.');
  error.name = 'AbortError';
  return error;
}

function buildDeterministicContent(request: AiAdapterRequest, options: MockAiProviderOptions): string {
  if (options.fixedResponse !== undefined) {
    return options.fixedResponse;
  }

  const lastUserMessage = [...request.messages]
    .reverse()
    .find((message) => message.role === 'user');
  const baseInput = lastUserMessage?.content ?? request.messages[request.messages.length - 1]?.content ?? '';
  const prefix = options.responsePrefix ?? 'mock-response';
  const systemNote = request.systemPrompt ? ` [system:${request.systemPrompt}]` : '';

  return `${prefix}(${request.model})${systemNote}: ${baseInput}`;
}

function estimateUsage(request: AiAdapterRequest, outputText: string) {
  const inputText = [request.systemPrompt ?? '', ...request.messages.map((m) => m.content)].join(' ').trim();
  const inputTokens = inputText.length === 0 ? 0 : inputText.split(/\s+/).length;
  const outputTokens = outputText.trim().length === 0 ? 0 : outputText.trim().split(/\s+/).length;

  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
  };
}

function splitIntoDeterministicChunks(content: string): string[] {
  const tokens = content.split(/(\s+)/).filter((part) => part.length > 0);
  return tokens.length > 0 ? tokens : [content];
}

export function createMockAiAdapter(options: MockAiProviderOptions = {}): AiProviderAdapter {
  const id = options.id ?? 'mock';
  const defaultModel = options.defaultModel ?? 'mock-ois-v1';
  const capabilities: AiProviderCapabilities = {
    streaming: options.capabilities?.streaming ?? true,
    systemPrompt: options.capabilities?.systemPrompt ?? true,
    supportsModelOverride: options.capabilities?.supportsModelOverride ?? true,
  };

  return {
    id,
    defaultModel,
    capabilities,

    async generate(request: AiAdapterRequest): Promise<AiAdapterResponse> {
      await waitWithAbort(options.delayMs ?? 0, request.signal);

      if (options.failWith !== undefined) {
        throw options.failWith instanceof Error
          ? options.failWith
          : new AiGatewayError({
              code: 'provider_error',
              message: String(options.failWith),
              provider: id,
            });
      }

      const content = buildDeterministicContent(request, options);
      return {
        id: `mock-res-${request.requestId}`,
        model: request.model,
        content,
        finishReason: options.finishReason ?? 'stop',
        usage: estimateUsage(request, content),
      };
    },

    async *stream(request: AiAdapterRequest): AsyncIterable<AiAdapterStreamChunk> {
      await waitWithAbort(options.delayMs ?? 0, request.signal);

      const content = buildDeterministicContent(request, options);
      const chunks = options.streamChunks ?? splitIntoDeterministicChunks(content);

      let emittedCount = 0;
      for (const chunkText of chunks) {
        await waitWithAbort(options.chunkDelayMs ?? 0, request.signal);

        if (
          options.failAfterChunks !== undefined &&
          emittedCount >= options.failAfterChunks &&
          options.failWith !== undefined
        ) {
          throw options.failWith instanceof Error
            ? options.failWith
            : new AiGatewayError({
                code: 'provider_error',
                message: String(options.failWith),
                provider: id,
              });
        }

        emittedCount += 1;
        yield { text: chunkText };
      }

      if (options.failAfterChunks === undefined && options.failWith !== undefined) {
        throw options.failWith instanceof Error
          ? options.failWith
          : new AiGatewayError({
              code: 'provider_error',
              message: String(options.failWith),
              provider: id,
            });
      }

      yield {
        finishReason: options.finishReason ?? 'stop',
        usage: estimateUsage(request, chunks.join('')),
      };
    },
  };
}
