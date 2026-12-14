import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, test } from 'node:test';
import { parseApiEnv } from '@ois/config';
import type {
  AiProviderId,
  AiProviderLastTestStatus,
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  ConfigurableAiProviderId,
} from '@ois/contracts';
import { createApiApp } from '../app.ts';
import { DEFAULT_CONVERSATION_TITLE, deriveConversationTitle } from '../chief-ai/prompts.ts';
import type {
  ConversationRepository,
  CreateTurnMessagesInput,
  CreateTurnMessagesResult,
  PrepareRetryResult,
  UpdateAssistantMessageInput,
} from '../chief-ai/repository.ts';
import { createChiefAiService } from '../chief-ai/service.ts';
import {
  createSecretBoxFromEnv,
  redactSecrets,
  SecretBoxError,
} from '../security/secretBox.ts';
import type {
  AiProviderSettingsRepository,
  StoredAiProviderRecord,
  UpdateProviderTestResultInput,
  UpsertAiProviderInput,
} from './repository.ts';
import { createAiSettingsService } from './service.ts';

const TEST_HEX_KEY_K1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_HEX_KEY_K2 = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

const CONNECTED_DB_HEALTH = {
  status: 'connected' as const,
  provider: 'postgresql' as const,
  orm: 'prisma' as const,
  configured: true,
  latencyMs: 1,
  message: 'Connected',
  checkedAt: '2026-12-13T00:00:00.000Z',
};

function createMemoryAiSettingsRepository(): {
  repo: AiProviderSettingsRepository;
  rawRecords: Map<ConfigurableAiProviderId, StoredAiProviderRecord>;
  getRawActive(): AiProviderId | null;
} {
  let activeProvider: AiProviderId | null = null;
  const records = new Map<ConfigurableAiProviderId, StoredAiProviderRecord>();

  const repo: AiProviderSettingsRepository = {
    async getActiveProvider() {
      return activeProvider;
    },
    async setActiveProvider(provider: AiProviderId) {
      activeProvider = provider;
    },
    async listProviderSettings() {
      return [...records.values()];
    },
    async getProviderSetting(provider: ConfigurableAiProviderId) {
      return records.get(provider) ?? null;
    },
    async upsertProviderSetting(input: UpsertAiProviderInput) {
      const now = new Date();
      const existing = records.get(input.provider);
      const next: StoredAiProviderRecord = {
        provider: input.provider,
        enabled: input.enabled ?? existing?.enabled ?? true,
        model: input.model !== undefined ? input.model : (existing?.model ?? null),
        baseUrl: input.baseUrl !== undefined ? input.baseUrl : (existing?.baseUrl ?? null),
        encryptedApiKey:
          input.encryptedApiKey !== undefined
            ? input.encryptedApiKey
            : (existing?.encryptedApiKey ?? null),
        encryptionKeyId:
          input.encryptionKeyId !== undefined
            ? input.encryptionKeyId
            : (existing?.encryptionKeyId ?? null),
        lastTestedAt: existing?.lastTestedAt ?? null,
        lastTestStatus: existing?.lastTestStatus ?? null,
        lastTestMessage: existing?.lastTestMessage ?? null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      records.set(input.provider, next);
      return next;
    },
    async deleteProviderSetting(provider: ConfigurableAiProviderId) {
      return records.delete(provider);
    },
    async updateTestResult(input: UpdateProviderTestResultInput) {
      const now = new Date();
      const existing = records.get(input.provider);
      const next: StoredAiProviderRecord = {
        provider: input.provider,
        enabled: existing?.enabled ?? true,
        model: existing?.model ?? null,
        baseUrl: existing?.baseUrl ?? null,
        encryptedApiKey: existing?.encryptedApiKey ?? null,
        encryptionKeyId: existing?.encryptionKeyId ?? null,
        lastTestedAt: input.lastTestedAt,
        lastTestStatus: input.lastTestStatus as AiProviderLastTestStatus,
        lastTestMessage: input.lastTestMessage,
        createdAt: existing?.createdAt ?? now,
        updatedAt: existing?.updatedAt ?? now,
      };
      records.set(input.provider, next);
    },
  };

  return {
    repo,
    rawRecords: records,
    getRawActive: () => activeProvider,
  };
}

function createMemoryConversationRepository(): ConversationRepository {
  let seq = 0;
  const conversations = new Map<
    string,
    { id: string; title: string; createdAt: string; updatedAt: string }
  >();
  const messagesByConv = new Map<string, ChiefAiMessage[]>();

  return {
    async listConversations(): Promise<ChiefAiConversationSummary[]> {
      return [...conversations.values()].map((conv) => {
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
    async getConversation(conversationId: string) {
      const conv = conversations.get(conversationId);
      if (!conv) return null;
      return { ...conv, messages: [...(messagesByConv.get(conversationId) ?? [])] };
    },
    async listMessages(conversationId: string) {
      if (!conversations.has(conversationId)) return null;
      return [...(messagesByConv.get(conversationId) ?? [])];
    },
    async renameConversation(conversationId: string, title: string) {
      const conv = conversations.get(conversationId);
      if (!conv) return null;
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
    async deleteConversation(conversationId: string) {
      messagesByConv.delete(conversationId);
      return conversations.delete(conversationId);
    },
    async createTurnMessages(input: CreateTurnMessagesInput): Promise<CreateTurnMessagesResult | null> {
      const conv = conversations.get(input.conversationId);
      if (!conv) return null;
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
    async updateAssistantMessage(input: UpdateAssistantMessageInput) {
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
          if (conv) conv.updatedAt = updated.updatedAt;
          return updated;
        }
      }
      throw new Error(`Message ${input.messageId} not found`);
    },
    async prepareRetryTurn(params): Promise<PrepareRetryResult | 'not_found' | 'not_retryable'> {
      const conv = conversations.get(params.conversationId);
      if (!conv) return 'not_found';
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

describe('SecretBox AES-256-GCM Encryption, Key Rotation & Redaction', () => {
  test('encrypts and decrypts with AAD binding and supports base64 + hex keys', () => {
    const base64Key = Buffer.from(TEST_HEX_KEY_K1, 'hex').toString('base64');
    const box = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: base64Key,
      OIS_ENCRYPTION_KEY_ID: 'prod-k1',
      OIS_ENCRYPTION_PREVIOUS_KEYS: undefined,
    });

    assert.equal(box.getStatus().valid, true);
    assert.equal(box.getStatus().keyId, 'prod-k1');

    const secret = 'AIzaSyFakeTestSecretKeyValue123456';
    const encrypted = box.encrypt(secret, 'ois-next:ai-provider:gemini');
    assert.ok(encrypted.ciphertext.startsWith('ois-enc:v1:prod-k1:'));
    assert.ok(!encrypted.ciphertext.includes(secret));

    const decrypted = box.decrypt(encrypted.ciphertext, 'ois-next:ai-provider:gemini');
    assert.equal(decrypted.plaintext, secret);
    assert.equal(decrypted.keyId, 'prod-k1');
    assert.equal(decrypted.needsRotation, false);

    // Cross-provider AAD mismatch must fail authentication
    assert.throws(
      () => box.decrypt(encrypted.ciphertext, 'ois-next:ai-provider:openai'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'decryption_failed',
    );
  });

  test('strictly rejects missing or invalid encryption key without plaintext downgrade', () => {
    const missingBox = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: undefined,
      OIS_ENCRYPTION_KEY_ID: 'k1',
      OIS_ENCRYPTION_PREVIOUS_KEYS: undefined,
    });
    assert.equal(missingBox.getStatus().configured, false);
    assert.equal(missingBox.getStatus().valid, false);
    assert.throws(
      () => missingBox.encrypt('sk-secret-key-123456', 'ctx'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'encryption_key_missing',
    );

    const invalidBox = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: 'too-short-invalid-key',
      OIS_ENCRYPTION_KEY_ID: 'k1',
      OIS_ENCRYPTION_PREVIOUS_KEYS: undefined,
    });
    assert.equal(invalidBox.getStatus().configured, true);
    assert.equal(invalidBox.getStatus().valid, false);
    assert.throws(
      () => invalidBox.encrypt('sk-secret-key-123456', 'ctx'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'encryption_key_invalid',
    );
  });

  test('supports decrypting previous key IDs and flagging needsRotation', () => {
    const boxV1 = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K1,
      OIS_ENCRYPTION_KEY_ID: 'k1',
      OIS_ENCRYPTION_PREVIOUS_KEYS: undefined,
    });
    const encryptedWithK1 = boxV1.encrypt('sk-legacy-secret-99999', 'ois-next:ai-provider:openai');

    const boxV2 = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K2,
      OIS_ENCRYPTION_KEY_ID: 'k2',
      OIS_ENCRYPTION_PREVIOUS_KEYS: `k1=${TEST_HEX_KEY_K1}`,
    });
    const decrypted = boxV2.decrypt(encryptedWithK1.ciphertext, 'ois-next:ai-provider:openai');
    assert.equal(decrypted.plaintext, 'sk-legacy-secret-99999');
    assert.equal(decrypted.keyId, 'k1');
    assert.equal(decrypted.needsRotation, true);

    const boxWithoutPrevious = createSecretBoxFromEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K2,
      OIS_ENCRYPTION_KEY_ID: 'k2',
      OIS_ENCRYPTION_PREVIOUS_KEYS: undefined,
    });
    assert.throws(
      () => boxWithoutPrevious.decrypt(encryptedWithK1.ciphertext, 'ois-next:ai-provider:openai'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'encryption_key_mismatch',
    );
  });

  test('redactSecrets strips bearer tokens, OpenAI/Gemini key patterns, DB URLs, and known secrets', () => {
    const sanitized = redactSecrets(
      'Bearer tok_abc.123 failed with sk-abcdef12345678 and AIzaSyAbCdEfGhIjKlMnOpQr and postgresql://user:pass@localhost:5432/db and custom-secret-val',
      ['custom-secret-val'],
    );
    assert.ok(!sanitized.includes('tok_abc.123'));
    assert.ok(!sanitized.includes('sk-abcdef12345678'));
    assert.ok(!sanitized.includes('AIzaSyAbCdEfGhIjKlMnOpQr'));
    assert.ok(!sanitized.includes('user:pass@localhost'));
    assert.ok(!sanitized.includes('custom-secret-val'));
  });
});

describe('AI Provider Settings API, Key Rotation & Dynamic Chief AI Switching', () => {
  test('saves encrypted keys without returning secrets, tests providers with mocked HTTP, and switches Chief AI dynamically without restart', async () => {
    const memSettings = createMemoryAiSettingsRepository();
    const convRepo = createMemoryConversationRepository();
    const env = parseApiEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K1,
      OIS_ENCRYPTION_KEY_ID: 'k1',
      AI_PROVIDER: 'mock',
    });

    const aiSettingsService = createAiSettingsService({
      env,
      repository: memSettings.repo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    const chiefAiService = createChiefAiService({
      env,
      aiSettingsService,
      repository: convRepo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    const app = createApiApp(env, { aiSettingsService, chiefAiService });

    const geminiSecret = 'AIzaSyTestGeminiSecretKey00001';
    const openaiSecret = 'sk-testOpenAiSecretKey00002';

    const originalFetch = globalThis.fetch;
    const outboundRequests: Array<{ url: string; headers: Record<string, string>; body: string }> = [];

    // Mock external provider HTTP calls (Gemini, OpenAI, Ollama) while delegating local loopback server calls
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith('http://127.0.0.1:')) {
        return originalFetch(input, init);
      }

      const hdrs: Record<string, string> = {};
      if (init?.headers && typeof init.headers === 'object' && !(init.headers instanceof Headers)) {
        for (const [k, v] of Object.entries(init.headers)) {
          if (typeof v === 'string') hdrs[k.toLowerCase()] = v;
        }
      } else if (init?.headers instanceof Headers) {
        init.headers.forEach((v, k) => {
          hdrs[k.toLowerCase()] = v;
        });
      }
      const bodyStr = typeof init?.body === 'string' ? init.body : '';
      outboundRequests.push({ url, headers: hdrs, body: bodyStr });

      if (url.includes('generativelanguage.googleapis.com')) {
        if (hdrs['x-goog-api-key'] !== geminiSecret) {
          return new Response(JSON.stringify({ error: { message: `Invalid key ${hdrs['x-goog-api-key']}` } }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.endsWith('/models') || url.includes('/models?')) {
          return new Response(
            JSON.stringify({
              models: [
                {
                  name: 'models/gemini-2.5-flash',
                  displayName: 'Gemini 2.5 Flash',
                  supportedGenerationMethods: ['generateContent', 'countTokens'],
                  inputTokenLimit: 1048576,
                  outputTokenLimit: 65536,
                },
                {
                  name: 'models/gemini-2.5-pro',
                  displayName: 'Gemini 2.5 Pro',
                  supportedGenerationMethods: ['generateContent', 'countTokens'],
                  inputTokenLimit: 1048576,
                  outputTokenLimit: 65536,
                },
                {
                  name: 'models/embedding-001',
                  displayName: 'Embedding 001',
                  supportedGenerationMethods: ['embedContent'],
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (url.includes(':streamGenerateContent')) {
          const sse = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Gemini live reply' }] }, finishReason: 'STOP' }] })}\n\n`;
          return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] }, finishReason: 'STOP' }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.includes('api.openai.com')) {
        if (hdrs['authorization'] !== `Bearer ${openaiSecret}`) {
          return new Response(JSON.stringify({ error: { message: 'Unauthorized sk-badkey123456' } }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            id: 'chatcmpl-1',
            model: 'gpt-4.1-mini',
            choices: [{ message: { content: 'OK' }, finish_reason: 'stop' }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.includes('ollama-internal.local:11434')) {
        const sse = `data: ${JSON.stringify({ model: 'qwen2.5:14b', choices: [{ delta: { content: 'Ollama live reply' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;
        return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }

      throw new Error(`Unexpected external fetch URL: ${url}`);
    }) as typeof fetch;

    try {
      await withServer(app, async (baseUrl) => {
        // 1. Save Gemini config -> verifies ciphertext stored & zero secret in API JSON
        const saveGeminiRes = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/gemini`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            enabled: true,
            apiKey: geminiSecret,
            model: 'gemini-2.5-flash',
          }),
        });
        assert.equal(saveGeminiRes.status, 200);
        const savedGeminiText = await saveGeminiRes.text();
        assert.ok(!savedGeminiText.includes(geminiSecret));
        const savedGeminiJson = JSON.parse(savedGeminiText);
        assert.equal(savedGeminiJson.provider.hasStoredApiKey, true);
        assert.equal(savedGeminiJson.provider.credentialSource, 'stored');

        const storedRaw = memSettings.rawRecords.get('gemini');
        assert.ok(storedRaw?.encryptedApiKey?.startsWith('ois-enc:v1:k1:'));
        assert.ok(!storedRaw?.encryptedApiKey?.includes(geminiSecret));

        // 2. GET settings never returns decrypted secrets
        const getSettingsRes = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers`);
        assert.equal(getSettingsRes.status, 200);
        const settingsBody = await getSettingsRes.text();
        assert.ok(!settingsBody.includes(geminiSecret));

        // 3. Test Gemini connection (succeeds) and OpenAI failed test (redacts secret)
        const testGeminiOk = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/gemini/test`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(testGeminiOk.status, 200);
        const testGeminiJson = (await testGeminiOk.json()) as { success: boolean };
        assert.equal(testGeminiJson.success, true);

        const badKey = 'sk-wrongSecretKey99999';
        const testOpenAiBad = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/openai/test`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ apiKey: badKey }),
        });
        assert.equal(testOpenAiBad.status, 200);
        const testOpenAiBadJson = (await testOpenAiBad.json()) as {
          success: boolean;
          errorCode: string | null;
        };
        assert.equal(testOpenAiBadJson.success, false);
        assert.equal(testOpenAiBadJson.errorCode, 'authentication_error');
        assert.ok(!JSON.stringify(testOpenAiBadJson).includes(badKey));

        // 4. Activate Gemini and verify Chief AI status & streaming use Gemini dynamically without restart
        const activateGemini = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/active`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider: 'gemini' }),
        });
        assert.equal(activateGemini.status, 200);

        const statusAfterGemini = await originalFetch(`${baseUrl}/api/v1/chief-ai/status`);
        const statusGeminiJson = (await statusAfterGemini.json()) as {
          ai: { mode: string; provider: string; configured: boolean };
        };
        assert.equal(statusGeminiJson.ai.mode, 'live');
        assert.equal(statusGeminiJson.ai.provider, 'gemini');
        assert.equal(statusGeminiJson.ai.configured, true);

        const convRes = await originalFetch(`${baseUrl}/api/v1/chief-ai/conversations`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ title: 'Provider Switch Session' }),
        });
        assert.equal(convRes.status, 201);
        const { conversation: conv } = (await convRes.json()) as {
          conversation: ChiefAiConversationDetail;
        };

        const msgGeminiRes = await originalFetch(
          `${baseUrl}/api/v1/chief-ai/conversations/${conv.id}/messages/stream`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: 'First message via Gemini' }),
          },
        );
        assert.equal(msgGeminiRes.status, 200);
        const sseGeminiText = await msgGeminiRes.text();
        assert.ok(sseGeminiText.includes('Gemini live reply'));

        // 5. Switch dynamically to Ollama (no restart) and continue the SAME conversation
        await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/ollama`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            enabled: true,
            model: 'qwen2.5:14b',
            baseUrl: 'http://ollama-internal.local:11434/v1',
          }),
        });
        await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/active`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider: 'ollama' }),
        });

        const msgOllamaRes = await originalFetch(
          `${baseUrl}/api/v1/chief-ai/conversations/${conv.id}/messages/stream`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: 'Second message via Ollama' }),
          },
        );
        assert.equal(msgOllamaRes.status, 200);
        const sseOllamaText = await msgOllamaRes.text();
        assert.ok(sseOllamaText.includes('Ollama live reply'));

        // Conversation still preserves all 4 turns (Gemini turn + Ollama turn)
        const detailRes = await originalFetch(`${baseUrl}/api/v1/chief-ai/conversations/${conv.id}`);
        const { conversation: detail } = (await detailRes.json()) as {
          conversation: ChiefAiConversationDetail;
        };
        assert.equal(detail.messages.length, 4);
        assert.equal(detail.messages[1]?.provider, 'gemini');
        assert.equal(detail.messages[3]?.provider, 'ollama');

        // 6. Select unconfigured OpenAI -> NO silent fallback to mock; explicit configuration_error
        await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/active`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider: 'openai' }),
        });
        const unconfiguredStatus = (await (
          await originalFetch(`${baseUrl}/api/v1/chief-ai/status`)
        ).json()) as { ai: { provider: string; configured: boolean } };
        assert.equal(unconfiguredStatus.ai.provider, 'openai');
        assert.equal(unconfiguredStatus.ai.configured, false);

        const failOpenAiRes = await originalFetch(
          `${baseUrl}/api/v1/chief-ai/conversations/${conv.id}/messages/stream`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: 'Should fail honestly' }),
          },
        );
        assert.equal(failOpenAiRes.status, 500);
        const failBody = (await failOpenAiRes.json()) as { code: string };
        assert.equal(failBody.code, 'configuration_error');

        // 7. Clear Gemini configuration
        const clearRes = await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/gemini`, {
          method: 'DELETE',
        });
        assert.equal(clearRes.status, 200);
        const clearJson = (await clearRes.json()) as {
          deleted: boolean;
          summary: { hasStoredApiKey: boolean };
        };
        assert.equal(clearJson.deleted, true);
        assert.equal(clearJson.summary.hasStoredApiKey, false);
      });
    } finally {
      globalThis.fetch = originalFetch;
    }

    assert.ok(outboundRequests.some((r) => r.url.includes('generativelanguage.googleapis.com')));
    assert.ok(outboundRequests.some((r) => r.url.includes('ollama-internal.local:11434')));
  });

  test('rotates encrypted keys from previous key ID to active key ID and rejects save without OIS_ENCRYPTION_KEY', async () => {
    const memSettings = createMemoryAiSettingsRepository();

    // Step 1: Save under k1
    const envK1 = parseApiEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K1,
      OIS_ENCRYPTION_KEY_ID: 'k1',
    });
    const serviceK1 = createAiSettingsService({
      env: envK1,
      repository: memSettings.repo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    await serviceK1.saveProviderConfig('openai', { apiKey: 'sk-rotate-me-secret-123' });
    const beforeCipher = memSettings.rawRecords.get('openai')?.encryptedApiKey;
    assert.ok(beforeCipher?.startsWith('ois-enc:v1:k1:'));

    // Step 2: Boot with k2 + previous k1 and rotate
    const envK2 = parseApiEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K2,
      OIS_ENCRYPTION_KEY_ID: 'k2',
      OIS_ENCRYPTION_PREVIOUS_KEYS: `k1=${TEST_HEX_KEY_K1}`,
    });
    const serviceK2 = createAiSettingsService({
      env: envK2,
      repository: memSettings.repo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    const rotation = await serviceK2.rotateEncryptionKeys();
    assert.equal(rotation.rotatedCount, 1);
    assert.equal(rotation.activeKeyId, 'k2');
    const afterCipher = memSettings.rawRecords.get('openai')?.encryptedApiKey;
    assert.ok(afterCipher?.startsWith('ois-enc:v1:k2:'));
    assert.notEqual(afterCipher, beforeCipher);

    // Verify rotated secret still resolves cleanly for runtime
    await serviceK2.selectActiveProvider('openai');
    const resolved = await serviceK2.resolveRuntimeAiEnvironment();
    assert.equal(resolved.activeProvider, 'openai');
    assert.equal(resolved.configurationError, null);
    assert.equal(resolved.env.AI_OPENAI_API_KEY, 'sk-rotate-me-secret-123');

    // Step 3: Missing encryption key refuses to save API key
    const envNoKey = parseApiEnv({});
    const serviceNoKey = createAiSettingsService({
      env: envNoKey,
      repository: memSettings.repo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    await assert.rejects(
      () => serviceNoKey.saveProviderConfig('gemini', { apiKey: 'AIzaSyShouldBeRejected0001' }),
      (error: unknown) =>
        error instanceof Error &&
        'code' in error &&
        (error as { code: string }).code === 'encryption_key_missing',
    );
  });

  test('discovers Gemini models via API, validates saved model compatibility without substitution, and classifies test errors', async () => {
    const memSettings = createMemoryAiSettingsRepository();
    const env = parseApiEnv({
      OIS_ENCRYPTION_KEY: TEST_HEX_KEY_K1,
      OIS_ENCRYPTION_KEY_ID: 'k1',
      AI_TIMEOUT_MS: '40',
    });

    const aiSettingsService = createAiSettingsService({
      env,
      repository: memSettings.repo,
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    const chiefAiService = createChiefAiService({
      env,
      aiSettingsService,
      repository: createMemoryConversationRepository(),
      checkDatabase: async () => CONNECTED_DB_HEALTH,
    });
    const app = createApiApp(env, { aiSettingsService, chiefAiService });

    const validKey = 'AIzaSyValidGeminiDiscoveryTest01';
    const originalFetch = globalThis.fetch;
    const requestedUrls: string[] = [];

    let simulateMode:
      | 'ok'
      | 'invalid_key_400'
      | 'permission_denied_403'
      | 'quota_429'
      | 'rate_limit_429'
      | 'network_error'
      | 'empty_generation'
      | 'gen_not_found_404'
      | 'gen_malformed_json'
      | 'gen_timeout' = 'ok';

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith('http://127.0.0.1:')) {
        return originalFetch(input, init);
      }

      assert.ok(!url.includes(validKey));
      requestedUrls.push(url);

      if (simulateMode === 'network_error') {
        throw new TypeError('connect ECONNREFUSED');
      }

      if (simulateMode === 'invalid_key_400') {
        return new Response(
          JSON.stringify({
            error: {
              code: 400,
              message: 'API key not valid. Please pass a valid API key.',
              status: 'INVALID_ARGUMENT',
              details: [{ reason: 'API_KEY_INVALID' }],
            },
          }),
          { status: 400 },
        );
      }

      if (simulateMode === 'permission_denied_403') {
        return new Response(
          JSON.stringify({
            error: {
              code: 403,
              message: 'Generative Language API is disabled.',
              status: 'PERMISSION_DENIED',
            },
          }),
          { status: 403 },
        );
      }

      if (simulateMode === 'quota_429') {
        return new Response(
          JSON.stringify({
            error: {
              code: 429,
              message: 'Quota exceeded for metric generate_content_free_tier_requests.',
              status: 'RESOURCE_EXHAUSTED',
            },
          }),
          { status: 429 },
        );
      }

      if (simulateMode === 'rate_limit_429') {
        return new Response(
          JSON.stringify({
            error: {
              code: 429,
              message: 'Too many requests in flight.',
              status: 'RESOURCE_EXHAUSTED',
            },
          }),
          { status: 429 },
        );
      }

      if (url.endsWith('/models') || url.includes('/models?')) {
        return new Response(
          JSON.stringify({
            models: [
              {
                name: 'models/gemini-2.5-flash',
                displayName: 'Gemini 2.5 Flash',
                description: 'Fast model',
                supportedGenerationMethods: ['generateContent', 'countTokens'],
                inputTokenLimit: 1048576,
                outputTokenLimit: 65536,
              },
              {
                name: 'models/gemini-2.5-pro',
                displayName: 'Gemini 2.5 Pro',
                description: 'Reasoning model',
                supportedGenerationMethods: ['generateContent', 'countTokens'],
                inputTokenLimit: 2097152,
                outputTokenLimit: 65536,
              },
              {
                name: 'models/embedding-001',
                displayName: 'Embedding 001',
                supportedGenerationMethods: ['embedContent'],
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.includes(':streamGenerateContent')) {
        const sse = `data: ${JSON.stringify({
          candidates: [{ content: { parts: [{ text: `Streamed from ${url}` }] }, finishReason: 'STOP' }],
        })}\n\n`;
        return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }

      if (url.includes(':generateContent')) {
        if (simulateMode === 'gen_not_found_404') {
          return new Response(
            JSON.stringify({
              error: {
                code: 404,
                message: 'Requested model was retired.',
                status: 'NOT_FOUND',
              },
            }),
            { status: 404 },
          );
        }
        if (simulateMode === 'gen_malformed_json') {
          return new Response('<html>bad upstream</html>', { status: 200 });
        }
        if (simulateMode === 'gen_timeout') {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              'abort',
              () => reject(init.signal?.reason ?? new DOMException('Timed out', 'TimeoutError')),
              { once: true },
            );
          });
        }
        if (simulateMode === 'empty_generation') {
          return new Response(
            JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'OK' }] }, finishReason: 'STOP' }],
          }),
          { status: 200 },
        );
      }

      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    try {
      await withServer(app, async (baseUrl) => {
        // 1. Discovery without saved key fails clearly with api_key_missing
        const missingKeyModels = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/models`,
        );
        assert.equal(missingKeyModels.status, 400);
        const missingKeyJson = (await missingKeyModels.json()) as { code: string };
        assert.equal(missingKeyJson.code, 'api_key_missing');

        // 2. Test connection without API key -> api_key_missing
        const testNoKey = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(((await testNoKey.json()) as { errorCode: string }).errorCode, 'api_key_missing');

        // 3. Save API key only (no model yet), then fetch models via endpoint
        const saveKeyOnly = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: validKey }),
          },
        );
        assert.equal(saveKeyOnly.status, 200);

        // Test connection with no model selected yet -> model_not_found
        const testNoModel = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(((await testNoModel.json()) as { errorCode: string }).errorCode, 'model_not_found');

        const discoverRes = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/models`,
        );
        assert.equal(discoverRes.status, 200);
        const discoverBody = await discoverRes.text();
        assert.ok(!discoverBody.includes(validKey));
        const discoverJson = JSON.parse(discoverBody) as {
          compatibleCount: number;
          totalCount: number;
          models: Array<{ id: string; compatible: boolean }>;
        };
        assert.equal(discoverJson.compatibleCount, 2);
        assert.equal(discoverJson.totalCount, 3);

        // 4. Reject unknown model & incompatible model (never silently substitute)
        const rejectUnknown = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'models/nonexistent-gemini-99' }),
          },
        );
        assert.equal(rejectUnknown.status, 400);
        assert.equal(((await rejectUnknown.json()) as { code: string }).code, 'model_not_found');

        const rejectIncompatible = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'models/embedding-001' }),
          },
        );
        assert.equal(rejectIncompatible.status, 400);
        assert.equal(
          ((await rejectIncompatible.json()) as { code: string }).code,
          'model_not_supported',
        );

        // 5. Save exact valid model -> persists verbatim
        const saveValidModel = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'models/gemini-2.5-flash' }),
          },
        );
        assert.equal(saveValidModel.status, 200);
        const savedModelJson = (await saveValidModel.json()) as {
          provider: { model: string | null };
        };
        assert.equal(savedModelJson.provider.model, 'models/gemini-2.5-flash');

        // 6. Test connection succeeds (calls :generateContent) and covers all error categories
        const testOk = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        const testOkJson = (await testOk.json()) as { success: boolean; model: string };
        assert.equal(testOkJson.success, true);
        assert.equal(testOkJson.model, 'models/gemini-2.5-flash');
        assert.ok(requestedUrls.some((u) => u.includes('/models/gemini-2.5-flash:generateContent')));

        // Incompatible model override in test -> model_not_supported
        const testIncompat = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'models/embedding-001' }),
          },
        );
        assert.equal(
          ((await testIncompat.json()) as { errorCode: string }).errorCode,
          'model_not_supported',
        );

        // Invalid key 400 -> authentication_error
        simulateMode = 'invalid_key_400';
        const testBadKey = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: 'AIzaWrong400Key' }),
          },
        );
        assert.equal(
          ((await testBadKey.json()) as { errorCode: string }).errorCode,
          'authentication_error',
        );

        // 403 -> permission_denied
        simulateMode = 'permission_denied_403';
        const testPerm = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: 'AIzaPermDeniedKey' }),
          },
        );
        assert.equal(
          ((await testPerm.json()) as { errorCode: string }).errorCode,
          'permission_denied',
        );

        // 429 quota -> quota_exceeded
        simulateMode = 'quota_429';
        const testQuota = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: 'AIzaQuotaKey' }),
          },
        );
        assert.equal(
          ((await testQuota.json()) as { errorCode: string }).errorCode,
          'quota_exceeded',
        );

        // 429 rate limit -> rate_limited
        simulateMode = 'rate_limit_429';
        const testRate = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: 'AIzaRateKey' }),
          },
        );
        assert.equal(
          ((await testRate.json()) as { errorCode: string }).errorCode,
          'rate_limited',
        );

        // Network failure -> provider_unavailable AND preserves previously saved Gemini model
        simulateMode = 'network_error';
        const failedRefresh = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/models`,
        );
        assert.equal(failedRefresh.status, 503);
        const settingsAfterRefreshErr = (await (
          await originalFetch(`${baseUrl}/api/v1/settings/ai-providers`)
        ).json()) as { providers: Array<{ provider: string; model: string | null }> };
        assert.equal(
          settingsAfterRefreshErr.providers.find((p) => p.provider === 'gemini')?.model,
          'models/gemini-2.5-flash',
        );

        const testNetwork = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: 'AIzaNetFailKey' }),
          },
        );
        assert.equal(
          ((await testNetwork.json()) as { errorCode: string }).errorCode,
          'provider_unavailable',
        );

        // Warm cache while ok, then test :generateContent failures (404, malformed JSON, timeout, safety block)
        simulateMode = 'ok';
        await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/gemini/models`);

        simulateMode = 'gen_not_found_404';
        const testGen404 = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(((await testGen404.json()) as { errorCode: string }).errorCode, 'model_not_found');

        simulateMode = 'gen_malformed_json';
        const testMalformedGen = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(
          ((await testMalformedGen.json()) as { errorCode: string }).errorCode,
          'provider_error',
        );

        simulateMode = 'gen_timeout';
        const testTimeoutGen = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(((await testTimeoutGen.json()) as { errorCode: string }).errorCode, 'timeout');

        simulateMode = 'empty_generation';
        const testEmptyGen = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini/test`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
        );
        assert.equal(
          ((await testEmptyGen.json()) as { errorCode: string }).errorCode,
          'provider_error',
        );

        // 7. Changing selected Gemini model in Settings immediately affects Chief AI without restart
        simulateMode = 'ok';
        await originalFetch(`${baseUrl}/api/v1/settings/ai-providers/active`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider: 'gemini' }),
        });
        const updateToPro = await originalFetch(
          `${baseUrl}/api/v1/settings/ai-providers/gemini`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'models/gemini-2.5-pro' }),
          },
        );
        assert.equal(updateToPro.status, 200);

        const convRes = await originalFetch(`${baseUrl}/api/v1/chief-ai/conversations`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ title: 'Dynamic Model Switch' }),
        });
        const { conversation: conv } = (await convRes.json()) as {
          conversation: ChiefAiConversationDetail;
        };
        const streamProRes = await originalFetch(
          `${baseUrl}/api/v1/chief-ai/conversations/${conv.id}/messages/stream`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: 'Verify new Gemini model immediately' }),
          },
        );
        assert.equal(streamProRes.status, 200);
        const streamProText = await streamProRes.text();
        assert.ok(streamProText.includes('/models/gemini-2.5-pro:streamGenerateContent?alt=sse'));
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
