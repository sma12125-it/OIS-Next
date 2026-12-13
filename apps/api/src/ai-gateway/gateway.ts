import { randomUUID } from 'node:crypto';
import type { ApiEnv } from '@ois/config';
import { AiGatewayError, normalizeAiGatewayError } from './errors.ts';
import { AiProviderRegistry, createDefaultAiProviderRegistry } from './registry.ts';
import type {
  AiAdapterRequest,
  AiFinishReason,
  AiGateway,
  AiGatewayRequest,
  AiGatewayResponse,
  AiProviderAdapter,
  AiProviderSummary,
  AiStreamEvent,
  AiUsage,
} from './types.ts';
import { validateAiGatewayRequest } from './validation.ts';

export interface CreateAiGatewayOptions {
  env: ApiEnv;
  registry?: AiProviderRegistry;
  adapters?: Record<string, AiProviderAdapter>;
}

interface ExecutionScope {
  signal: AbortSignal;
  isTimedOut: () => boolean;
  isCallerAborted: () => boolean;
  cleanup: () => void;
}

function createExecutionScope(timeoutMs: number, callerSignal?: AbortSignal): ExecutionScope {
  const controller = new AbortController();
  let timedOut = false;
  let callerAborted = false;

  const abortFromCaller = (): void => {
    if (!controller.signal.aborted) {
      callerAborted = true;
      const reason =
        callerSignal?.reason instanceof Error
          ? callerSignal.reason
          : Object.assign(new Error('AI Gateway request was cancelled.'), { name: 'AbortError' });
      controller.abort(reason);
    }
  };

  if (callerSignal?.aborted) {
    abortFromCaller();
  } else if (callerSignal) {
    callerSignal.addEventListener('abort', abortFromCaller, { once: true });
  }

  const timer = setTimeout(() => {
    if (!controller.signal.aborted) {
      timedOut = true;
      const timeoutError = Object.assign(
        new Error(`AI provider request timed out after ${timeoutMs}ms.`),
        { name: 'TimeoutError' },
      );
      controller.abort(timeoutError);
    }
  }, timeoutMs);

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    isCallerAborted: () => callerAborted,
    cleanup: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    },
  };
}

function resolveModel(
  requestedModel: string | undefined,
  env: ApiEnv,
  adapter: AiProviderAdapter,
): string {
  if (requestedModel) {
    if (!adapter.capabilities.supportsModelOverride && requestedModel !== adapter.defaultModel) {
      throw new AiGatewayError({
        code: 'invalid_request',
        message: `AI provider "${adapter.id}" does not support model overrides.`,
        provider: adapter.id,
      });
    }

    return requestedModel;
  }

  return env.AI_DEFAULT_MODEL ?? adapter.defaultModel;
}

export function createAiGateway(options: CreateAiGatewayOptions): AiGateway {
  const registry = options.registry ?? createDefaultAiProviderRegistry();

  if (options.adapters) {
    for (const [id, adapter] of Object.entries(options.adapters)) {
      registry.register(id, () => adapter);
    }
  }

  const adapter = registry.resolve(options.env.AI_PROVIDER, options.env);

  const buildAdapterRequest = (
    request: AiGatewayRequest,
    signal: AbortSignal,
  ): AiAdapterRequest => {
    const validated = validateAiGatewayRequest(request);
    const model = resolveModel(validated.model, options.env, adapter);

    return {
      requestId: validated.requestId ?? randomUUID(),
      model,
      messages: validated.messages,
      systemPrompt: validated.systemPrompt,
      temperature: validated.temperature,
      maxTokens: validated.maxTokens,
      signal,
      metadata: validated.metadata,
    };
  };

  return {
    getActiveProvider(): AiProviderSummary {
      return {
        id: adapter.id,
        defaultModel: options.env.AI_DEFAULT_MODEL ?? adapter.defaultModel,
        capabilities: { ...adapter.capabilities },
      };
    },

    listRegisteredProviders(): string[] {
      return registry.listProviderIds();
    },

    async generate(request: AiGatewayRequest): Promise<AiGatewayResponse> {
      const timeoutMs = request.timeoutMs ?? options.env.AI_TIMEOUT_MS;
      const validated = validateAiGatewayRequest(request);
      const effectiveTimeoutMs = validated.timeoutMs ?? timeoutMs;
      const scope = createExecutionScope(effectiveTimeoutMs, request.signal);

      try {
        if (scope.signal.aborted) {
          throw scope.signal.reason;
        }

        const adapterRequest = buildAdapterRequest(request, scope.signal);
        const adapterResponse = await adapter.generate(adapterRequest);

        if (scope.signal.aborted) {
          throw scope.signal.reason;
        }

        return {
          id: adapterResponse.id ?? adapterRequest.requestId,
          provider: adapter.id,
          model: adapterResponse.model ?? adapterRequest.model,
          content: adapterResponse.content,
          finishReason: adapterResponse.finishReason ?? 'stop',
          ...(adapterResponse.usage ? { usage: adapterResponse.usage } : {}),
        };
      } catch (error) {
        throw normalizeAiGatewayError(error, {
          provider: adapter.id,
          timedOut: scope.isTimedOut(),
          aborted: scope.isCallerAborted(),
        });
      } finally {
        scope.cleanup();
      }
    },

    async *stream(request: AiGatewayRequest): AsyncIterable<AiStreamEvent> {
      const validated = validateAiGatewayRequest(request);

      if (!adapter.capabilities.streaming) {
        throw new AiGatewayError({
          code: 'configuration_error',
          message: `AI provider "${adapter.id}" does not support streaming.`,
          provider: adapter.id,
        });
      }

      const effectiveTimeoutMs = validated.timeoutMs ?? options.env.AI_TIMEOUT_MS;
      const scope = createExecutionScope(effectiveTimeoutMs, request.signal);

      try {
        if (scope.signal.aborted) {
          throw scope.signal.reason;
        }

        const adapterRequest = buildAdapterRequest(request, scope.signal);
        const streamId = adapterRequest.requestId;

        yield {
          type: 'start',
          id: streamId,
          provider: adapter.id,
          model: adapterRequest.model,
        };

        let accumulatedContent = '';
        let chunkIndex = 0;
        let finishReason: AiFinishReason = 'stop';
        let usage: AiUsage | undefined;

        for await (const chunk of adapter.stream(adapterRequest)) {
          if (scope.signal.aborted) {
            throw scope.signal.reason;
          }

          if (chunk.text !== undefined && chunk.text.length > 0) {
            accumulatedContent += chunk.text;
            yield {
              type: 'delta',
              id: streamId,
              text: chunk.text,
              index: chunkIndex,
            };
            chunkIndex += 1;
          }

          if (chunk.finishReason !== undefined) {
            finishReason = chunk.finishReason;
          }

          if (chunk.usage !== undefined) {
            usage = chunk.usage;
          }
        }

        if (scope.signal.aborted) {
          throw scope.signal.reason;
        }

        yield {
          type: 'completed',
          id: streamId,
          provider: adapter.id,
          model: adapterRequest.model,
          content: accumulatedContent,
          finishReason,
          ...(usage ? { usage } : {}),
        };
      } catch (error) {
        throw normalizeAiGatewayError(error, {
          provider: adapter.id,
          timedOut: scope.isTimedOut(),
          aborted: scope.isCallerAborted(),
        });
      } finally {
        scope.cleanup();
      }
    },
  };
}
