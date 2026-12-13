import type { ApiEnv } from '@ois/config';
import type {
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  ChiefAiSseEvent,
  ChiefAiStatusResponse,
  DatabaseHealth,
  SendChiefAiMessageResponse,
} from '@ois/contracts';
import {
  AiGatewayError,
  createAiGateway,
  createBuiltInAiProviderRegistry,
  type AiGateway,
  type AiProviderRegistry,
} from '../ai-gateway/index.ts';
import { ensureChiefAiSchema } from '../db/ensureChiefAiSchema.ts';
import { checkDatabaseHealth, getPrismaClient } from '../db/prisma.ts';
import type {
  AiSettingsService,
  ResolvedRuntimeAiEnvironment,
} from '../ai-settings/service.ts';
import { redactSecrets } from '../security/secretBox.ts';
import { buildChiefAiGatewayRequest } from './prompts.ts';
import {
  createPrismaConversationRepository,
  isPrismaDatabaseConnectivityError,
  isPrismaSchemaMissingError,
  type ConversationRepository,
} from './repository.ts';

export class ChiefAiServiceError extends Error {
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
    this.name = 'ChiefAiServiceError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
  }
}

export interface CreateChiefAiServiceOptions {
  env: ApiEnv;
  registry?: AiProviderRegistry;
  gateway?: AiGateway;
  aiSettingsService?: AiSettingsService;
  resolveRuntimeAiEnvironment?: () => Promise<ResolvedRuntimeAiEnvironment>;
  repository?: ConversationRepository | null;
  resolveRepository?: () => Promise<ConversationRepository>;
  checkDatabase?: () => Promise<DatabaseHealth>;
}

export interface ChiefAiService {
  getStatus(): Promise<ChiefAiStatusResponse>;
  listConversations(): Promise<ChiefAiConversationSummary[]>;
  createConversation(title?: string): Promise<ChiefAiConversationDetail>;
  getConversation(conversationId: string): Promise<ChiefAiConversationDetail>;
  getMessages(conversationId: string): Promise<ChiefAiMessage[]>;
  renameConversation(conversationId: string, title: string): Promise<ChiefAiConversationSummary>;
  deleteConversation(conversationId: string): Promise<void>;
  sendMessage(
    conversationId: string,
    content: string,
    signal?: AbortSignal,
  ): Promise<SendChiefAiMessageResponse>;
  streamMessage(
    conversationId: string,
    content: string,
    signal?: AbortSignal,
    systemPromptOverride?: string,
  ): AsyncIterable<ChiefAiSseEvent>;
  streamRetry(conversationId: string, signal?: AbortSignal): AsyncIterable<ChiefAiSseEvent>;
}

function mapGatewayErrorToServiceError(error: unknown): ChiefAiServiceError {
  if (error instanceof ChiefAiServiceError) {
    return error;
  }

  if (error instanceof AiGatewayError) {
    return new ChiefAiServiceError({
      code: error.code,
      message: error.message,
      statusCode: error.statusCode,
      retryable: error.retryable,
      cause: error,
    });
  }

  return new ChiefAiServiceError({
    code: 'provider_error',
    message: 'An unexpected error occurred while processing the AI request.',
    statusCode: 502,
    retryable: false,
    cause: error,
  });
}

export function createChiefAiService(options: CreateChiefAiServiceOptions): ChiefAiService {
  const registry = options.registry ?? createBuiltInAiProviderRegistry();
  const activeConversationStreams = new Set<string>();

  const checkDb =
    options.checkDatabase ?? (() => checkDatabaseHealth(options.env.DATABASE_URL));

  const resolveGatewaySafe = async (): Promise<{
    gateway: AiGateway | null;
    error: AiGatewayError | null;
    activeProvider: string;
    effectiveModel: string;
  }> => {
    if (options.gateway) {
      const summary = options.gateway.getActiveProvider();
      return {
        gateway: options.gateway,
        error: null,
        activeProvider: summary.id,
        effectiveModel: summary.defaultModel,
      };
    }

    if (options.resolveRuntimeAiEnvironment || options.aiSettingsService) {
      try {
        const resolvedEnv = options.resolveRuntimeAiEnvironment
          ? await options.resolveRuntimeAiEnvironment()
          : await options.aiSettingsService!.resolveRuntimeAiEnvironment();

        if (resolvedEnv.configurationError) {
          return {
            gateway: null,
            error: resolvedEnv.configurationError,
            activeProvider: resolvedEnv.activeProvider,
            effectiveModel: resolvedEnv.effectiveModel,
          };
        }

        const gateway = createAiGateway({ env: resolvedEnv.env, registry });
        const summary = gateway.getActiveProvider();
        return {
          gateway,
          error: null,
          activeProvider: summary.id,
          effectiveModel: summary.defaultModel,
        };
      } catch (error) {
        return {
          gateway: null,
          error:
            error instanceof AiGatewayError
              ? error
              : new AiGatewayError({
                  code: 'configuration_error',
                  message:
                    error instanceof Error
                      ? redactSecrets(error.message)
                      : 'AI provider configuration requires attention.',
                  provider: options.env.AI_PROVIDER,
                  cause: error,
                }),
          activeProvider: options.env.AI_PROVIDER,
          effectiveModel: options.env.AI_DEFAULT_MODEL ?? 'unconfigured',
        };
      }
    }

    try {
      const gateway = createAiGateway({ env: options.env, registry });
      const summary = gateway.getActiveProvider();
      return {
        gateway,
        error: null,
        activeProvider: summary.id,
        effectiveModel: summary.defaultModel,
      };
    } catch (error) {
      return {
        gateway: null,
        error:
          error instanceof AiGatewayError
            ? error
            : new AiGatewayError({
                code: 'configuration_error',
                message:
                  error instanceof Error
                    ? redactSecrets(error.message)
                    : 'AI Gateway provider configuration is invalid.',
                provider: options.env.AI_PROVIDER,
                cause: error,
              }),
        activeProvider: options.env.AI_PROVIDER,
        effectiveModel: options.env.AI_DEFAULT_MODEL ?? 'unconfigured',
      };
    }
  };

  const requireGateway = async (): Promise<AiGateway> => {
    const resolved = await resolveGatewaySafe();
    if (!resolved.gateway) {
      throw mapGatewayErrorToServiceError(resolved.error);
    }
    return resolved.gateway;
  };

  const requireRepository = async (): Promise<ConversationRepository> => {
    if (options.resolveRepository) {
      return options.resolveRepository();
    }

    if (options.repository !== undefined) {
      if (options.repository === null) {
        throw new ChiefAiServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL database is not configured or reachable. Conversation persistence is unavailable in this environment.',
          statusCode: 503,
          retryable: true,
        });
      }
      return options.repository;
    }

    const databaseUrl = options.env.DATABASE_URL?.trim();
    const prisma = getPrismaClient(databaseUrl);
    if (!prisma || !databaseUrl) {
      throw new ChiefAiServiceError({
        code: 'database_unavailable',
        message:
          'DATABASE_URL is not configured. Connect PostgreSQL to create and persist Chief AI conversations.',
        statusCode: 503,
        retryable: true,
      });
    }

    await ensureChiefAiSchema(prisma, databaseUrl);
    return createPrismaConversationRepository(prisma);
  };

  const withRepository = async <T>(
    operation: (repo: ConversationRepository) => Promise<T>,
  ): Promise<T> => {
    try {
      const repo = await requireRepository();
      return await operation(repo);
    } catch (error) {
      if (error instanceof ChiefAiServiceError) {
        throw error;
      }
      if (isPrismaSchemaMissingError(error)) {
        throw new ChiefAiServiceError({
          code: 'database_schema_missing',
          message:
            'Chief AI database tables are not initialized. Run Prisma migrations (npm run db:migrate) and retry.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      if (isPrismaDatabaseConnectivityError(error)) {
        throw new ChiefAiServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL is configured but currently unreachable. Conversation persistence cannot complete.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      throw error;
    }
  };

  async function* executeStreamingTurn(params: {
    repo: ConversationRepository;
    gateway: AiGateway;
    conversationId: string;
    conversationTitle: string;
    userMessage: ChiefAiMessage;
    assistantMessage: ChiefAiMessage;
    priorHistory: ChiefAiMessage[];
    signal?: AbortSignal;
    systemPromptOverride?: string;
  }): AsyncIterable<ChiefAiSseEvent> {
    const activeProvider = params.gateway.getActiveProvider();
    const aiMode = activeProvider.id === 'mock' ? 'mock' : 'live';

    yield {
      type: 'session',
      conversationId: params.conversationId,
      conversationTitle: params.conversationTitle,
      userMessage: params.userMessage,
      assistantMessage: params.assistantMessage,
      aiMode,
      provider: activeProvider.id,
      model: activeProvider.defaultModel,
    };

    let accumulatedContent = '';
    let resolvedModel = activeProvider.defaultModel;
    let resolvedProvider = activeProvider.id;

    try {
      const gatewayRequest = buildChiefAiGatewayRequest({
        history: params.priorHistory,
        requestId: params.assistantMessage.id,
        signal: params.signal,
        ...(params.systemPromptOverride
          ? { systemPrompt: params.systemPromptOverride }
          : {}),
      });

      for await (const event of params.gateway.stream(gatewayRequest)) {
        if (event.type === 'start') {
          resolvedModel = event.model;
          resolvedProvider = event.provider;
        } else if (event.type === 'delta') {
          accumulatedContent += event.text;
          yield {
            type: 'delta',
            conversationId: params.conversationId,
            messageId: params.assistantMessage.id,
            text: event.text,
            index: event.index,
          };
        } else if (event.type === 'completed') {
          resolvedModel = event.model;
          resolvedProvider = event.provider;
          const finalContent = event.content || accumulatedContent;
          const persisted = await params.repo.updateAssistantMessage({
            messageId: params.assistantMessage.id,
            status: 'completed',
            content: finalContent,
            provider: resolvedProvider,
            model: resolvedModel,
            metadata: {
              finishReason: event.finishReason,
              ...(event.usage ? { usage: event.usage } : {}),
            },
          });

          yield {
            type: 'completed',
            conversationId: params.conversationId,
            message: persisted,
          };
          return;
        }
      }

      const persisted = await params.repo.updateAssistantMessage({
        messageId: params.assistantMessage.id,
        status: 'completed',
        content: accumulatedContent,
        provider: resolvedProvider,
        model: resolvedModel,
      });

      yield {
        type: 'completed',
        conversationId: params.conversationId,
        message: persisted,
      };
    } catch (error) {
      const gatewayError =
        error instanceof AiGatewayError
          ? error
          : new AiGatewayError({
              code: params.signal?.aborted ? 'aborted' : 'provider_error',
              message:
                error instanceof Error && error.message.trim().length > 0
                  ? error.message
                  : 'Unexpected AI generation error.',
              provider: resolvedProvider,
              cause: error,
            });

      const isInterruption =
        gatewayError.code === 'aborted' || gatewayError.code === 'timeout';

      const persisted = await params.repo
        .updateAssistantMessage({
          messageId: params.assistantMessage.id,
          status: isInterruption ? 'interrupted' : 'failed',
          content: accumulatedContent,
          provider: resolvedProvider,
          model: resolvedModel,
          errorCode: gatewayError.code,
          errorMessage: gatewayError.message,
        })
        .catch(() => null);

      if (isInterruption) {
        const fallbackMsg: ChiefAiMessage = persisted ?? {
          ...params.assistantMessage,
          status: 'interrupted',
          content: accumulatedContent,
          errorCode: gatewayError.code,
          errorMessage: gatewayError.message,
        };

        yield {
          type: 'interrupted',
          conversationId: params.conversationId,
          message: fallbackMsg,
          reason: gatewayError.code === 'timeout' ? 'timeout' : 'aborted',
        };
        return;
      }

      yield {
        type: 'error',
        conversationId: params.conversationId,
        ...(persisted ? { message: persisted } : {}),
        error: {
          code: gatewayError.code,
          message: gatewayError.message,
          retryable: gatewayError.retryable,
        },
      };
    }
  }

  return {
    async getStatus(): Promise<ChiefAiStatusResponse> {
      const [dbHealth, resolved] = await Promise.all([checkDb(), resolveGatewaySafe()]);

      const providerSummary = resolved.gateway?.getActiveProvider();
      const providerId = providerSummary?.id ?? resolved.activeProvider;
      const mode = providerId === 'mock' ? 'mock' : 'live';

      const aiMessage = !resolved.gateway
        ? redactSecrets(
            resolved.error?.message ?? 'AI provider configuration requires attention.',
          )
        : mode === 'mock'
          ? 'Deterministic mock AI provider is active (simulated responses for development and testing).'
          : `Live AI provider "${providerId}" is active.`;

      return {
        ai: {
          mode,
          provider: providerId,
          model: providerSummary?.defaultModel ?? resolved.effectiveModel,
          streaming: providerSummary?.capabilities.streaming ?? false,
          configured: Boolean(resolved.gateway),
          message: aiMessage,
        },
        persistence: {
          status: dbHealth.status,
          persistent: dbHealth.status === 'connected',
          provider: 'postgresql',
          message: dbHealth.message,
        },
      };
    },

    async listConversations(): Promise<ChiefAiConversationSummary[]> {
      return withRepository((repo) => repo.listConversations());
    },

    async createConversation(title?: string): Promise<ChiefAiConversationDetail> {
      return withRepository((repo) => repo.createConversation(title));
    },

    async getConversation(conversationId: string): Promise<ChiefAiConversationDetail> {
      const detail = await withRepository((repo) => repo.getConversation(conversationId));
      if (!detail) {
        throw new ChiefAiServiceError({
          code: 'not_found',
          message: `Conversation "${conversationId}" was not found.`,
          statusCode: 404,
        });
      }
      return detail;
    },

    async getMessages(conversationId: string): Promise<ChiefAiMessage[]> {
      const messages = await withRepository((repo) => repo.listMessages(conversationId));
      if (!messages) {
        throw new ChiefAiServiceError({
          code: 'not_found',
          message: `Conversation "${conversationId}" was not found.`,
          statusCode: 404,
        });
      }
      return messages;
    },

    async renameConversation(
      conversationId: string,
      title: string,
    ): Promise<ChiefAiConversationSummary> {
      const renamed = await withRepository((repo) => repo.renameConversation(conversationId, title));
      if (!renamed) {
        throw new ChiefAiServiceError({
          code: 'not_found',
          message: `Conversation "${conversationId}" was not found.`,
          statusCode: 404,
        });
      }
      return renamed;
    },

    async deleteConversation(conversationId: string): Promise<void> {
      if (activeConversationStreams.has(conversationId)) {
        throw new ChiefAiServiceError({
          code: 'stream_in_progress',
          message: 'Cannot delete conversation while an assistant response is streaming.',
          statusCode: 409,
          retryable: true,
        });
      }

      const deleted = await withRepository((repo) => repo.deleteConversation(conversationId));
      if (!deleted) {
        throw new ChiefAiServiceError({
          code: 'not_found',
          message: `Conversation "${conversationId}" was not found.`,
          statusCode: 404,
        });
      }
    },

    async sendMessage(
      conversationId: string,
      content: string,
      signal?: AbortSignal,
    ): Promise<SendChiefAiMessageResponse> {
      if (activeConversationStreams.has(conversationId)) {
        throw new ChiefAiServiceError({
          code: 'stream_in_progress',
          message: 'An assistant response is already in progress for this conversation.',
          statusCode: 409,
          retryable: true,
        });
      }

      const gateway = await requireGateway();
      const activeProvider = gateway.getActiveProvider();

      activeConversationStreams.add(conversationId);
      try {
        const { repo, turn } = await withRepository(async (resolvedRepo) => ({
          repo: resolvedRepo,
          turn: await resolvedRepo.createTurnMessages({
            conversationId,
            userContent: content,
            provider: activeProvider.id,
            model: activeProvider.defaultModel,
          }),
        }));

        if (!turn) {
          throw new ChiefAiServiceError({
            code: 'not_found',
            message: `Conversation "${conversationId}" was not found.`,
            statusCode: 404,
          });
        }

        try {
          const gatewayRequest = buildChiefAiGatewayRequest({
            history: turn.history,
            requestId: turn.assistantMessage.id,
            signal,
          });
          const aiResponse = await gateway.generate(gatewayRequest);

          const assistantMessage = await repo.updateAssistantMessage({
            messageId: turn.assistantMessage.id,
            status: 'completed',
            content: aiResponse.content,
            provider: aiResponse.provider,
            model: aiResponse.model,
            metadata: {
              finishReason: aiResponse.finishReason,
              ...(aiResponse.usage ? { usage: aiResponse.usage } : {}),
            },
          });

          return {
            conversationId,
            conversationTitle: turn.conversationTitle,
            userMessage: turn.userMessage,
            assistantMessage,
          };
        } catch (error) {
          const mapped = mapGatewayErrorToServiceError(error);
          const isInterruption = mapped.code === 'aborted' || mapped.code === 'timeout';

          await repo
            .updateAssistantMessage({
              messageId: turn.assistantMessage.id,
              status: isInterruption ? 'interrupted' : 'failed',
              content: '',
              provider: activeProvider.id,
              model: activeProvider.defaultModel,
              errorCode: mapped.code,
              errorMessage: mapped.message,
            })
            .catch(() => {});

          throw mapped;
        }
      } finally {
        activeConversationStreams.delete(conversationId);
      }
    },

    async *streamMessage(
      conversationId: string,
      content: string,
      signal?: AbortSignal,
      systemPromptOverride?: string,
    ): AsyncIterable<ChiefAiSseEvent> {
      if (activeConversationStreams.has(conversationId)) {
        throw new ChiefAiServiceError({
          code: 'stream_in_progress',
          message: 'An assistant response is already in progress for this conversation.',
          statusCode: 409,
          retryable: true,
        });
      }

      const gateway = await requireGateway();
      const activeProvider = gateway.getActiveProvider();

      activeConversationStreams.add(conversationId);
      try {
        const { repo, turn } = await withRepository(async (resolvedRepo) => ({
          repo: resolvedRepo,
          turn: await resolvedRepo.createTurnMessages({
            conversationId,
            userContent: content,
            provider: activeProvider.id,
            model: activeProvider.defaultModel,
          }),
        }));

        if (!turn) {
          throw new ChiefAiServiceError({
            code: 'not_found',
            message: `Conversation "${conversationId}" was not found.`,
            statusCode: 404,
          });
        }

        yield* executeStreamingTurn({
          repo,
          gateway,
          conversationId,
          conversationTitle: turn.conversationTitle,
          userMessage: turn.userMessage,
          assistantMessage: turn.assistantMessage,
          priorHistory: turn.history,
          signal,
          systemPromptOverride,
        });
      } finally {
        activeConversationStreams.delete(conversationId);
      }
    },

    async *streamRetry(conversationId: string, signal?: AbortSignal): AsyncIterable<ChiefAiSseEvent> {
      if (activeConversationStreams.has(conversationId)) {
        throw new ChiefAiServiceError({
          code: 'stream_in_progress',
          message: 'An assistant response is already in progress for this conversation.',
          statusCode: 409,
          retryable: true,
        });
      }

      const gateway = await requireGateway();
      const activeProvider = gateway.getActiveProvider();

      activeConversationStreams.add(conversationId);
      try {
        const { repo, prepared } = await withRepository(async (resolvedRepo) => ({
          repo: resolvedRepo,
          prepared: await resolvedRepo.prepareRetryTurn({
            conversationId,
            provider: activeProvider.id,
            model: activeProvider.defaultModel,
          }),
        }));

        if (prepared === 'not_found') {
          throw new ChiefAiServiceError({
            code: 'not_found',
            message: `Conversation "${conversationId}" was not found.`,
            statusCode: 404,
          });
        }

        if (prepared === 'not_retryable') {
          throw new ChiefAiServiceError({
            code: 'invalid_state',
            message: 'The latest message is not a failed or interrupted assistant response.',
            statusCode: 409,
          });
        }

        const lastUserMessage = [...prepared.priorHistory]
          .reverse()
          .find((message) => message.role === 'user');

        if (!lastUserMessage) {
          throw new ChiefAiServiceError({
            code: 'invalid_state',
            message: 'Cannot retry because no user message precedes the assistant turn.',
            statusCode: 409,
          });
        }

        yield* executeStreamingTurn({
          repo,
          gateway,
          conversationId,
          conversationTitle: prepared.conversationTitle,
          userMessage: lastUserMessage,
          assistantMessage: prepared.assistantMessage,
          priorHistory: prepared.priorHistory,
          signal,
        });
      } finally {
        activeConversationStreams.delete(conversationId);
      }
    },
  };
}
