import { resolveAiGatewayConfig, type ApiEnv } from '@ois/config';
import { createGeminiRestAdapter } from './adapters/gemini.ts';
import { createMockAiAdapter } from './adapters/mock.ts';
import { createOpenAiCompatibleAdapter } from './adapters/openai-compatible.ts';
import { AiGatewayError } from './errors.ts';
import type { AiProviderAdapter } from './types.ts';

export type AiProviderFactory = (env: ApiEnv) => AiProviderAdapter;

export interface AiProviderRegistryOptions {
  includeDefaultMock?: boolean;
  includeBuiltInProviders?: boolean;
  factories?: Record<string, AiProviderFactory>;
}

export class AiProviderRegistry {
  private readonly factories = new Map<string, AiProviderFactory>();

  constructor(options: AiProviderRegistryOptions = {}) {
    if (options.includeDefaultMock ?? true) {
      this.register('mock', (env) =>
        createMockAiAdapter({
          defaultModel: env.AI_DEFAULT_MODEL ?? 'mock-ois-v1',
        }),
      );
    }

    if (options.includeBuiltInProviders) {
      this.register('openai', (env) => {
        const config = resolveAiGatewayConfig(env).providers.openai;
        return createOpenAiCompatibleAdapter({
          id: 'openai',
          defaultModel: env.AI_DEFAULT_MODEL ?? 'gpt-4.1-mini',
          baseUrl: config?.baseUrl ?? 'https://api.openai.com/v1',
          apiKey: config?.apiKey,
          requireApiKey: true,
        });
      });

      this.register('ollama', (env) => {
        const config = resolveAiGatewayConfig(env).providers.ollama;
        return createOpenAiCompatibleAdapter({
          id: 'ollama',
          defaultModel: env.AI_DEFAULT_MODEL ?? 'llama3.1',
          baseUrl: config?.baseUrl ?? 'http://localhost:11434/v1',
          apiKey: config?.apiKey,
          requireApiKey: false,
        });
      });

      this.register('gemini', (env) => {
        const config = resolveAiGatewayConfig(env).providers.gemini;
        return createGeminiRestAdapter({
          id: 'gemini',
          defaultModel: env.AI_DEFAULT_MODEL ?? 'gemini-2.5-flash',
          baseUrl: config?.baseUrl,
          apiKey: config?.apiKey,
        });
      });
    }

    if (options.factories) {
      for (const [id, factory] of Object.entries(options.factories)) {
        this.register(id, factory);
      }
    }
  }

  register(providerId: string, factory: AiProviderFactory): this {
    const normalizedId = providerId.trim().toLowerCase();
    if (!normalizedId) {
      throw new AiGatewayError({
        code: 'configuration_error',
        message: 'AI provider identifier must not be empty.',
      });
    }

    this.factories.set(normalizedId, factory);
    return this;
  }

  has(providerId: string): boolean {
    return this.factories.has(providerId.trim().toLowerCase());
  }

  listProviderIds(): string[] {
    return [...this.factories.keys()].sort();
  }

  resolve(providerId: string, env: ApiEnv): AiProviderAdapter {
    const normalizedId = providerId.trim().toLowerCase();
    const factory = this.factories.get(normalizedId);

    if (!factory) {
      const registered = this.listProviderIds();
      const registeredLabel = registered.length > 0 ? registered.join(', ') : 'none';
      throw new AiGatewayError({
        code: 'configuration_error',
        message: `AI provider "${normalizedId}" is not registered. Available providers: ${registeredLabel}.`,
        provider: normalizedId || undefined,
      });
    }

    try {
      return factory(env);
    } catch (error) {
      if (error instanceof AiGatewayError) {
        throw error;
      }

      throw new AiGatewayError({
        code: 'configuration_error',
        message:
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : `Failed to initialize AI provider "${normalizedId}".`,
        provider: normalizedId,
        cause: error,
      });
    }
  }
}

export function createDefaultAiProviderRegistry(): AiProviderRegistry {
  return new AiProviderRegistry();
}

export function createBuiltInAiProviderRegistry(): AiProviderRegistry {
  return new AiProviderRegistry({ includeBuiltInProviders: true });
}
