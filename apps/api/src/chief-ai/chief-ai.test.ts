import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, test } from 'node:test';
import { parseApiEnv } from '@ois/config';
import type {
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  ChiefAiSseEvent,
} from '@ois/contracts';
import {
  AiGatewayError,
  createAiGateway,
  createMockAiAdapter,
} from '../ai-gateway/index.ts';
import { createApiApp } from '../app.ts';
import {
  buildChiefAiGatewayRequest,
  DEFAULT_CONVERSATION_TITLE,
  deriveConversationTitle,
  selectContextMessages,
} from './prompts.ts';
import type {
  ConversationRepository,
  CreateTurnMessagesInput,
  CreateTurnMessagesResult,
  PrepareRetryResult,
  UpdateAssistantMessageInput,
} from './repository.ts';
import { createChiefAiService } from './service.ts';

function createTestConversationRepository(): ConversationRepository {
  let seq = 0;
  const conversations = new Map<
    string,
    { id: string; title: string; createdAt: string; updatedAt: string }
  >();
  const messagesByConv = new Map<string, ChiefAiMessage[]>();

  return {
    async listConversations(): Promise<ChiefAiConversationSummary[]> {
      return [...conversations.values()]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((conv) => {
          const msgs = messagesByConv.get(conv.id) ?? [];
          const last = msgs[msgs.length - 1];
          return {
            id: conv.id,
            title: conv.title,
            messageCount: msgs.length,
            lastMessagePreview: last?.content ? last.content.slice(0, 96) : null,
            createdAt: conv.createdAt,
            updatedAt: conv.updatedAt,
          };
        });
    },

    async createConversation(title?: string): Promise<ChiefAiConversationDetail> {
      seq += 1;
      const now = new Date(Date.now() + seq).toISOString();
      const id = `conv-${seq}`;
      const record = {
        id,
        title: title?.trim() || DEFAULT_CONVERSATION_TITLE,
        createdAt: now,
        updatedAt: now,
      };
      conversations.set(id, record);
      messagesByConv.set(id, []);
      return { ...record, messages: [] };
    },

    async getConversation(conversationId: string): Promise<ChiefAiConversationDetail | null> {
      const conv = conversations.get(conversationId);
      if (!conv) {
        return null;
      }
      return {
        ...conv,
        messages: [...(messagesByConv.get(conversationId) ?? [])],
      };
    },

    async listMessages(conversationId: string): Promise<ChiefAiMessage[] | null> {
      if (!conversations.has(conversationId)) {
        return null;
      }
      return [...(messagesByConv.get(conversationId) ?? [])];
    },

    async renameConversation(
      conversationId: string,
      title: string,
    ): Promise<ChiefAiConversationSummary | null> {
      const conv = conversations.get(conversationId);
      if (!conv) {
        return null;
      }
      conv.title = title.trim();
      conv.updatedAt = new Date().toISOString();
      const msgs = messagesByConv.get(conversationId) ?? [];
      return {
        id: conv.id,
        title: conv.title,
        messageCount: msgs.length,
        lastMessagePreview: msgs[msgs.length - 1]?.content ?? null,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
      };
    },

    async deleteConversation(conversationId: string): Promise<boolean> {
      messagesByConv.delete(conversationId);
      return conversations.delete(conversationId);
    },

    async createTurnMessages(
      input: CreateTurnMessagesInput,
    ): Promise<CreateTurnMessagesResult | null> {
      const conv = conversations.get(input.conversationId);
      if (!conv) {
        return null;
      }
      const existing = messagesByConv.get(input.conversationId) ?? [];
      const nextSeq = existing.length > 0 ? existing[existing.length - 1]!.sequence + 1 : 1;
      if (existing.length === 0 && conv.title === DEFAULT_CONVERSATION_TITLE) {
        conv.title = deriveConversationTitle(input.userContent);
      }
      seq += 1;
      const now = new Date(Date.now() + seq).toISOString();
      const userMessage: ChiefAiMessage = {
        id: `msg-${seq}`,
        conversationId: conv.id,
        sequence: nextSeq,
        role: 'user',
        content: input.userContent,
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
      seq += 1;
      const assistantMessage: ChiefAiMessage = {
        id: `msg-${seq}`,
        conversationId: conv.id,
        sequence: nextSeq + 1,
        role: 'assistant',
        content: '',
        status: 'streaming',
        provider: input.provider,
        model: input.model,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
      existing.push(userMessage, assistantMessage);
      conv.updatedAt = now;
      return {
        conversationTitle: conv.title,
        userMessage,
        assistantMessage,
        history: existing.slice(0, -1),
      };
    },

    async updateAssistantMessage(input: UpdateAssistantMessageInput): Promise<ChiefAiMessage> {
      for (const [convId, list] of messagesByConv.entries()) {
        const index = list.findIndex((msg) => msg.id === input.messageId);
        if (index !== -1) {
          const current = list[index]!;
          const updated: ChiefAiMessage = {
            ...current,
            status: input.status,
            content: input.content,
            provider: input.provider !== undefined ? input.provider : current.provider,
            model: input.model !== undefined ? input.model : current.model,
            errorCode: input.errorCode ?? null,
            errorMessage: input.errorMessage ?? null,
            updatedAt: new Date().toISOString(),
          };
          list[index] = updated;
          const conv = conversations.get(convId);
          if (conv) {
            conv.updatedAt = updated.updatedAt;
          }
          return updated;
        }
      }
      throw new Error(`Message ${input.messageId} not found`);
    },

    async prepareRetryTurn(params): Promise<PrepareRetryResult | 'not_found' | 'not_retryable'> {
      const conv = conversations.get(params.conversationId);
      if (!conv) {
        return 'not_found';
      }
      const list = messagesByConv.get(params.conversationId) ?? [];
      const last = list[list.length - 1];
      if (!last || last.role !== 'assistant' || (last.status !== 'failed' && last.status !== 'interrupted')) {
        return 'not_retryable';
      }
      const resetMsg: ChiefAiMessage = {
        ...last,
        status: 'streaming',
        content: '',
        provider: params.provider,
        model: params.model,
        errorCode: null,
        errorMessage: null,
        updatedAt: new Date().toISOString(),
      };
      list[list.length - 1] = resetMsg;
      return {
        conversationTitle: conv.title,
        assistantMessage: resetMsg,
        priorHistory: list.slice(0, -1),
      };
    },
  };
}

async function withServer(
  app: http.RequestListener,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function parseSsePayloads(rawText: string): ChiefAiSseEvent[] {
  return rawText
    .split(/\r?\n\r?\n/)
    .map((frame) => frame.trim())
    .filter(Boolean)
    .map((frame) => {
      const dataLine = frame
        .split(/\r?\n/)
        .find((line) => line.startsWith('data:'))
        ?.slice(5)
        .trim();
      assert.ok(dataLine);
      return JSON.parse(dataLine) as ChiefAiSseEvent;
    });
}

describe('Chief AI context construction and prompt boundaries', () => {
  test('bounds conversation context by message count and characters while keeping systemPrompt separate', () => {
    const now = new Date().toISOString();
    const history: ChiefAiMessage[] = [
      {
        id: 'm1',
        conversationId: 'c1',
        sequence: 1,
        role: 'user',
        content: 'Old message 1',
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'm2',
        conversationId: 'c1',
        sequence: 2,
        role: 'assistant',
        content: 'Failed draft should be skipped',
        status: 'failed',
        provider: 'mock',
        model: 'mock-ois-v1',
        errorCode: 'provider_error',
        errorMessage: 'boom',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'm3',
        conversationId: 'c1',
        sequence: 3,
        role: 'user',
        content: 'Recent objective description',
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'm4',
        conversationId: 'c1',
        sequence: 4,
        role: 'assistant',
        content: 'Recent guidance',
        status: 'completed',
        provider: 'mock',
        model: 'mock-ois-v1',
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const selected = selectContextMessages(history, { maxMessages: 2, maxChars: 100 });
    assert.deepEqual(selected, [
      { role: 'user', content: 'Recent objective description' },
      { role: 'assistant', content: 'Recent guidance' },
    ]);

    const gatewayReq = buildChiefAiGatewayRequest({
      history,
      requestId: 'req-ctx',
    });
    assert.ok(gatewayReq.systemPrompt?.includes('Chief AI'));
    assert.equal(gatewayReq.messages.some((m) => m.role === 'system'), false);
  });
});

describe('Chief AI API endpoints, persistence, SSE streaming, interruption, and DB-unconfigured behavior', () => {
  test('reports database_unavailable (503) honestly when DATABASE_URL is unset', async () => {
    const env = parseApiEnv({});
    const app = createApiApp(env, true);

    await withServer(app, async (baseUrl) => {
      const statusRes = await fetch(`${baseUrl}/api/v1/chief-ai/status`);
      assert.equal(statusRes.status, 200);
      const statusBody = (await statusRes.json()) as {
        ai: { mode: string; provider: string };
        persistence: { status: string; persistent: boolean };
      };
      assert.equal(statusBody.ai.mode, 'mock');
      assert.equal(statusBody.persistence.status, 'unconfigured');
      assert.equal(statusBody.persistence.persistent, false);

      const listRes = await fetch(`${baseUrl}/api/v1/chief-ai/conversations`);
      assert.equal(listRes.status, 503);
      const errorBody = (await listRes.json()) as { code: string };
      assert.equal(errorBody.code, 'database_unavailable');
    });
  });

  test('handles full conversation CRUD, ordered persistence, non-streaming turn, and SSE stream sequence', async () => {
    const env = parseApiEnv({ AI_PROVIDER: 'mock' });
    const repo = createTestConversationRepository();
    const service = createChiefAiService({
      env,
      repository: repo,
      checkDatabase: async () => ({
        status: 'connected',
        provider: 'postgresql',
        orm: 'prisma',
        configured: true,
        latencyMs: 2,
        message: 'Connected',
        checkedAt: new Date().toISOString(),
      }),
    });
    const app = createApiApp(env, { chiefAiService: service });

    await withServer(app, async (baseUrl) => {
      const createdRes = await fetch(`${baseUrl}/api/v1/chief-ai/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(createdRes.status, 201);
      const createdBody = (await createdRes.json()) as {
        conversation: ChiefAiConversationDetail;
      };
      const convId = createdBody.conversation.id;

      // Validation check
      const invalidMsgRes = await fetch(
        `${baseUrl}/api/v1/chief-ai/conversations/${convId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: '   ' }),
        },
      );
      assert.equal(invalidMsgRes.status, 400);

      // Non-streaming turn
      const sendRes = await fetch(`${baseUrl}/api/v1/chief-ai/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Improve customer onboarding workflow' }),
      });
      assert.equal(sendRes.status, 201);
      const sendBody = (await sendRes.json()) as {
        conversationTitle: string;
        userMessage: ChiefAiMessage;
        assistantMessage: ChiefAiMessage;
      };
      assert.equal(sendBody.conversationTitle, 'Improve customer onboarding workflow');
      assert.equal(sendBody.userMessage.sequence, 1);
      assert.equal(sendBody.assistantMessage.sequence, 2);
      assert.equal(sendBody.assistantMessage.status, 'completed');

      // SSE streaming turn
      const streamRes = await fetch(
        `${baseUrl}/api/v1/chief-ai/conversations/${convId}/messages/stream`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: 'What metrics should we track?' }),
        },
      );
      assert.equal(streamRes.status, 200);
      assert.match(streamRes.headers.get('content-type') ?? '', /text\/event-stream/);
      const sseText = await streamRes.text();
      const events = parseSsePayloads(sseText);
      assert.equal(events[0]?.type, 'session');
      assert.ok(events.some((e) => e.type === 'delta'));
      assert.equal(events[events.length - 1]?.type, 'completed');

      // Retrieve ordered messages
      const historyRes = await fetch(
        `${baseUrl}/api/v1/chief-ai/conversations/${convId}/messages`,
      );
      assert.equal(historyRes.status, 200);
      const historyBody = (await historyRes.json()) as { messages: ChiefAiMessage[] };
      assert.deepEqual(
        historyBody.messages.map((m) => [m.sequence, m.role, m.status]),
        [
          [1, 'user', 'completed'],
          [2, 'assistant', 'completed'],
          [3, 'user', 'completed'],
          [4, 'assistant', 'completed'],
        ],
      );

      // Rename & delete
      const renameRes = await fetch(`${baseUrl}/api/v1/chief-ai/conversations/${convId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Onboarding Strategy' }),
      });
      assert.equal(renameRes.status, 200);

      const deleteRes = await fetch(`${baseUrl}/api/v1/chief-ai/conversations/${convId}`, {
        method: 'DELETE',
      });
      assert.equal(deleteRes.status, 200);

      const afterDelete = await fetch(`${baseUrl}/api/v1/chief-ai/conversations/${convId}`);
      assert.equal(afterDelete.status, 404);
    });
  });

  test('persists interrupted or failed turns cleanly and supports retry without duplicating user message', async () => {
    const env = parseApiEnv({ AI_PROVIDER: 'mock', AI_TIMEOUT_MS: '5000' });
    const repo = createTestConversationRepository();

    let shouldFail = true;
    const flakyAdapter = {
      id: 'mock',
      defaultModel: 'mock-ois-v1',
      capabilities: { streaming: true, systemPrompt: true, supportsModelOverride: true },
      async generate() {
        return { content: 'ok', finishReason: 'stop' as const };
      },
      async *stream() {
        yield { text: 'Initial partial output' };
        if (shouldFail) {
          throw new AiGatewayError({
            code: 'rate_limited',
            message: 'Simulated provider rate limit',
            provider: 'mock',
          });
        }
        yield { text: ' — completed cleanly' };
        yield { finishReason: 'stop' as const };
      },
    };

    const gateway = createAiGateway({ env, adapters: { mock: flakyAdapter } });
    const service = createChiefAiService({ env, gateway, repository: repo });
    const conv = await service.createConversation('Resilience Test');

    const failEvents: ChiefAiSseEvent[] = [];
    for await (const event of service.streamMessage(conv.id, 'Assess delivery risk')) {
      failEvents.push(event);
    }

    assert.equal(failEvents[0]?.type, 'session');
    assert.equal(failEvents[failEvents.length - 1]?.type, 'error');

    const afterFail = await service.getConversation(conv.id);
    assert.equal(afterFail.messages.length, 2);
    assert.equal(afterFail.messages[0]?.role, 'user');
    assert.equal(afterFail.messages[1]?.status, 'failed');
    assert.equal(afterFail.messages[1]?.content, 'Initial partial output');

    // Retry without duplicating user message
    shouldFail = false;
    const retryEvents: ChiefAiSseEvent[] = [];
    for await (const event of service.streamRetry(conv.id)) {
      retryEvents.push(event);
    }
    assert.equal(retryEvents[retryEvents.length - 1]?.type, 'completed');

    const afterRetry = await service.getConversation(conv.id);
    assert.equal(afterRetry.messages.length, 2);
    assert.equal(afterRetry.messages[0]?.sequence, 1);
    assert.equal(afterRetry.messages[1]?.sequence, 2);
    assert.equal(afterRetry.messages[1]?.status, 'completed');
    assert.equal(afterRetry.messages[1]?.content, 'Initial partial output — completed cleanly');
  });

  test('handles caller cancellation mid-stream by marking message interrupted', async () => {
    const env = parseApiEnv({ AI_PROVIDER: 'mock', AI_TIMEOUT_MS: '5000' });
    const repo = createTestConversationRepository();
    const gateway = createAiGateway({
      env,
      adapters: {
        mock: createMockAiAdapter({
          streamChunks: ['Chunk 1 ', 'Chunk 2 ', 'Chunk 3'],
          chunkDelayMs: 25,
        }),
      },
    });
    const service = createChiefAiService({ env, gateway, repository: repo });
    const conv = await service.createConversation('Cancellation Test');

    const controller = new AbortController();
    const seen: ChiefAiSseEvent[] = [];

    for await (const event of service.streamMessage(conv.id, 'Stop midway', controller.signal)) {
      seen.push(event);
      if (event.type === 'delta') {
        controller.abort();
      }
    }

    assert.equal(seen[seen.length - 1]?.type, 'interrupted');
    const detail = await service.getConversation(conv.id);
    assert.equal(detail.messages[1]?.status, 'interrupted');
    assert.equal(detail.messages[1]?.content, 'Chunk 1 ');
  });

  test('maps missing Chief AI tables (Prisma P2021) to 503 database_schema_missing instead of 500', async () => {
    const env = parseApiEnv({ AI_PROVIDER: 'mock', AI_TIMEOUT_MS: '5000' });
    const missingSchemaRepo = {
      ...createTestConversationRepository(),
      async listConversations() {
        const err = new Error('The table public.ChiefAiConversation does not exist in the current database.');
        Object.assign(err, { code: 'P2021' });
        throw err;
      },
    };
    const service = createChiefAiService({ env, repository: missingSchemaRepo });
    const app = createApiApp(env, { mountStandaloneApiHandlers: true, chiefAiService: service });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/v1/chief-ai/conversations`);
      assert.equal(res.status, 503);
      const body = (await res.json()) as { code: string };
      assert.equal(body.code, 'database_schema_missing');
    });
  });
});
