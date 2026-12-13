import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  ChiefAiMessageRole,
  ChiefAiMessageStatus,
} from '@ois/contracts';
import { DEFAULT_CONVERSATION_TITLE, deriveConversationTitle } from './prompts.ts';

export interface CreateTurnMessagesInput {
  conversationId: string;
  userContent: string;
  provider: string;
  model: string;
}

export interface CreateTurnMessagesResult {
  conversationTitle: string;
  userMessage: ChiefAiMessage;
  assistantMessage: ChiefAiMessage;
  history: ChiefAiMessage[];
}

export interface UpdateAssistantMessageInput {
  messageId: string;
  status: ChiefAiMessageStatus;
  content: string;
  provider?: string | null;
  model?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
}

export interface PrepareRetryResult {
  conversationTitle: string;
  assistantMessage: ChiefAiMessage;
  priorHistory: ChiefAiMessage[];
}

export interface ConversationRepository {
  listConversations(): Promise<ChiefAiConversationSummary[]>;
  createConversation(title?: string): Promise<ChiefAiConversationDetail>;
  getConversation(conversationId: string): Promise<ChiefAiConversationDetail | null>;
  listMessages(conversationId: string): Promise<ChiefAiMessage[] | null>;
  renameConversation(
    conversationId: string,
    title: string,
  ): Promise<ChiefAiConversationSummary | null>;
  deleteConversation(conversationId: string): Promise<boolean>;
  createTurnMessages(input: CreateTurnMessagesInput): Promise<CreateTurnMessagesResult | null>;
  updateAssistantMessage(input: UpdateAssistantMessageInput): Promise<ChiefAiMessage>;
  prepareRetryTurn(params: {
    conversationId: string;
    provider: string;
    model: string;
  }): Promise<PrepareRetryResult | 'not_found' | 'not_retryable'>;
}

interface RawMessageRecord {
  id: string;
  conversationId: string;
  sequence: number;
  role: string;
  content: string;
  status: string;
  provider: string | null;
  model: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function mapMessage(record: RawMessageRecord): ChiefAiMessage {
  return {
    id: record.id,
    conversationId: record.conversationId,
    sequence: record.sequence,
    role: record.role as ChiefAiMessageRole,
    content: record.content,
    status: record.status as ChiefAiMessageStatus,
    provider: record.provider,
    model: record.model,
    errorCode: record.errorCode,
    errorMessage: record.errorMessage,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function buildPreview(content: string | null | undefined): string | null {
  if (!content) {
    return null;
  }
  const normalized = content.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return null;
  }
  return normalized.length <= 96 ? normalized : `${normalized.slice(0, 95).trim()}…`;
}

export function isPrismaDatabaseConnectivityError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const name = 'name' in error ? String(error.name) : '';
  if (name === 'PrismaClientInitializationError') {
    return true;
  }

  const code = 'code' in error ? String(error.code) : '';
  return code === 'P1000' || code === 'P1001' || code === 'P1002' || code === 'P1003';
}

export function isPrismaSchemaMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const code = 'code' in error ? String(error.code) : '';
  return code === 'P2021' || code === 'P2022';
}

export function createPrismaConversationRepository(prisma: PrismaClient): ConversationRepository {
  return {
    async listConversations(): Promise<ChiefAiConversationSummary[]> {
      const records = await prisma.chiefAiConversation.findMany({
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: { select: { messages: true } },
          messages: {
            orderBy: { sequence: 'desc' },
            take: 1,
            select: { content: true },
          },
        },
      });

      return records.map((conv) => ({
        id: conv.id,
        title: conv.title,
        messageCount: conv._count.messages,
        lastMessagePreview: buildPreview(conv.messages[0]?.content),
        createdAt: conv.createdAt.toISOString(),
        updatedAt: conv.updatedAt.toISOString(),
      }));
    },

    async createConversation(title?: string): Promise<ChiefAiConversationDetail> {
      const normalizedTitle = title?.trim() || DEFAULT_CONVERSATION_TITLE;
      const created = await prisma.chiefAiConversation.create({
        data: { title: normalizedTitle },
      });

      return {
        id: created.id,
        title: created.title,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
        messages: [],
      };
    },

    async getConversation(conversationId: string): Promise<ChiefAiConversationDetail | null> {
      const record = await prisma.chiefAiConversation.findUnique({
        where: { id: conversationId },
        include: {
          messages: {
            orderBy: { sequence: 'asc' },
          },
        },
      });

      if (!record) {
        return null;
      }

      return {
        id: record.id,
        title: record.title,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
        messages: record.messages.map(mapMessage),
      };
    },

    async listMessages(conversationId: string): Promise<ChiefAiMessage[] | null> {
      const exists = await prisma.chiefAiConversation.findUnique({
        where: { id: conversationId },
        select: { id: true },
      });

      if (!exists) {
        return null;
      }

      const messages = await prisma.chiefAiMessage.findMany({
        where: { conversationId },
        orderBy: { sequence: 'asc' },
      });

      return messages.map(mapMessage);
    },

    async renameConversation(
      conversationId: string,
      title: string,
    ): Promise<ChiefAiConversationSummary | null> {
      try {
        const updated = await prisma.chiefAiConversation.update({
          where: { id: conversationId },
          data: { title: title.trim() },
          include: {
            _count: { select: { messages: true } },
            messages: {
              orderBy: { sequence: 'desc' },
              take: 1,
              select: { content: true },
            },
          },
        });

        return {
          id: updated.id,
          title: updated.title,
          messageCount: updated._count.messages,
          lastMessagePreview: buildPreview(updated.messages[0]?.content),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        };
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return null;
        }
        throw error;
      }
    },

    async deleteConversation(conversationId: string): Promise<boolean> {
      try {
        await prisma.chiefAiConversation.delete({
          where: { id: conversationId },
        });
        return true;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return false;
        }
        throw error;
      }
    },

    async createTurnMessages(
      input: CreateTurnMessagesInput,
    ): Promise<CreateTurnMessagesResult | null> {
      return prisma.$transaction(async (tx) => {
        const conversation = await tx.chiefAiConversation.findUnique({
          where: { id: input.conversationId },
          include: {
            messages: {
              orderBy: { sequence: 'asc' },
            },
          },
        });

        if (!conversation) {
          return null;
        }

        const lastSequence =
          conversation.messages.length > 0
            ? conversation.messages[conversation.messages.length - 1]!.sequence
            : 0;

        const nextTitle =
          conversation.messages.length === 0 && conversation.title === DEFAULT_CONVERSATION_TITLE
            ? deriveConversationTitle(input.userContent)
            : conversation.title;

        const userMessage = await tx.chiefAiMessage.create({
          data: {
            conversationId: conversation.id,
            sequence: lastSequence + 1,
            role: 'user',
            content: input.userContent,
            status: 'completed',
          },
        });

        const assistantMessage = await tx.chiefAiMessage.create({
          data: {
            conversationId: conversation.id,
            sequence: lastSequence + 2,
            role: 'assistant',
            content: '',
            status: 'streaming',
            provider: input.provider,
            model: input.model,
          },
        });

        await tx.chiefAiConversation.update({
          where: { id: conversation.id },
          data: { title: nextTitle, updatedAt: new Date() },
        });

        const mappedUser = mapMessage(userMessage);
        const mappedAssistant = mapMessage(assistantMessage);

        return {
          conversationTitle: nextTitle,
          userMessage: mappedUser,
          assistantMessage: mappedAssistant,
          history: [...conversation.messages.map(mapMessage), mappedUser],
        };
      });
    },

    async updateAssistantMessage(input: UpdateAssistantMessageInput): Promise<ChiefAiMessage> {
      const updated = await prisma.chiefAiMessage.update({
        where: { id: input.messageId },
        data: {
          status: input.status,
          content: input.content,
          ...(input.provider !== undefined ? { provider: input.provider } : {}),
          ...(input.model !== undefined ? { model: input.model } : {}),
          errorCode: input.errorCode ?? null,
          errorMessage: input.errorMessage ?? null,
          ...(input.metadata !== undefined
            ? { metadataJson: input.metadata as Prisma.InputJsonValue }
            : {}),
        },
      });

      await prisma.chiefAiConversation.update({
        where: { id: updated.conversationId },
        data: { updatedAt: new Date() },
      });

      return mapMessage(updated);
    },

    async prepareRetryTurn(params: {
      conversationId: string;
      provider: string;
      model: string;
    }): Promise<PrepareRetryResult | 'not_found' | 'not_retryable'> {
      return prisma.$transaction(async (tx) => {
        const conversation = await tx.chiefAiConversation.findUnique({
          where: { id: params.conversationId },
          include: {
            messages: {
              orderBy: { sequence: 'asc' },
            },
          },
        });

        if (!conversation) {
          return 'not_found';
        }

        const lastMessage = conversation.messages[conversation.messages.length - 1];
        if (
          !lastMessage ||
          lastMessage.role !== 'assistant' ||
          (lastMessage.status !== 'failed' && lastMessage.status !== 'interrupted')
        ) {
          return 'not_retryable';
        }

        const updatedAssistant = await tx.chiefAiMessage.update({
          where: { id: lastMessage.id },
          data: {
            status: 'streaming',
            content: '',
            provider: params.provider,
            model: params.model,
            errorCode: null,
            errorMessage: null,
          },
        });

        const priorHistory = conversation.messages.slice(0, -1).map(mapMessage);

        return {
          conversationTitle: conversation.title,
          assistantMessage: mapMessage(updatedAssistant),
          priorHistory,
        };
      });
    },
  };
}
