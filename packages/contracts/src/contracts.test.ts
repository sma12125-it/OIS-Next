import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiProvidersSettingsResponseSchema,
  ChiefAiConversationDetailSchema,
  ChiefAiSseEventSchema,
  ChiefAiStatusResponseSchema,
  CreateChiefAiConversationRequestSchema,
  RenameChiefAiConversationRequestSchema,
  RotateEncryptionKeysResponseSchema,
  SaveAiProviderConfigRequestSchema,
  SelectActiveAiProviderRequestSchema,
  SendChiefAiMessageRequestSchema,
  TestAiProviderResponseSchema,
} from './index.ts';

test('validates Chief AI conversation and message request schemas', () => {
  const createBlank = CreateChiefAiConversationRequestSchema.parse({ title: '   ' });
  assert.equal(createBlank.title, undefined);

  const renamed = RenameChiefAiConversationRequestSchema.parse({ title: '  Q3 Operating Plan  ' });
  assert.equal(renamed.title, 'Q3 Operating Plan');

  assert.throws(() => RenameChiefAiConversationRequestSchema.parse({ title: '   ' }));
  assert.throws(() => SendChiefAiMessageRequestSchema.parse({ content: '   ' }));
});

test('validates Chief AI status, conversation detail, and SSE event union', () => {
  const status = ChiefAiStatusResponseSchema.parse({
    ai: {
      mode: 'mock',
      provider: 'mock',
      model: 'mock-ois-v1',
      streaming: true,
      configured: true,
      message: 'Deterministic mock AI provider is active.',
    },
    persistence: {
      status: 'unconfigured',
      persistent: false,
      provider: 'postgresql',
      message: 'DATABASE_URL is not configured.',
    },
  });
  assert.equal(status.ai.mode, 'mock');
  assert.equal(status.persistence.persistent, false);

  const now = new Date().toISOString();
  const detail = ChiefAiConversationDetailSchema.parse({
    id: 'conv-1',
    title: 'Market Entry',
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: 'msg-1',
        conversationId: 'conv-1',
        sequence: 1,
        role: 'user',
        content: 'Clarify our target customer segment.',
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
  });
  assert.equal(detail.messages.length, 1);

  const deltaEvent = ChiefAiSseEventSchema.parse({
    type: 'delta',
    conversationId: 'conv-1',
    messageId: 'msg-2',
    text: 'First chunk',
    index: 0,
  });
  assert.equal(deltaEvent.type, 'delta');
});

test('validates AI provider settings request and response contracts', () => {
  const saveReq = SaveAiProviderConfigRequestSchema.parse({
    enabled: true,
    apiKey: '  sk-test-value  ',
    model: '  gpt-4.1-mini ',
    baseUrl: '   ',
  });
  assert.equal(saveReq.apiKey, 'sk-test-value');
  assert.equal(saveReq.model, 'gpt-4.1-mini');
  assert.equal(saveReq.baseUrl, null);

  assert.throws(() =>
    SaveAiProviderConfigRequestSchema.parse({
      baseUrl: 'ftp://invalid.example.com',
    }),
  );

  const activeReq = SelectActiveAiProviderRequestSchema.parse({ provider: 'ollama' });
  assert.equal(activeReq.provider, 'ollama');
  assert.throws(() => SelectActiveAiProviderRequestSchema.parse({ provider: 'unknown' }));

  const settingsRes = AiProvidersSettingsResponseSchema.parse({
    activeProvider: 'gemini',
    activeProviderSource: 'database',
    persistence: {
      status: 'connected',
      persistent: true,
      message: 'Connected',
    },
    encryption: {
      configured: true,
      valid: true,
      keyId: 'k1',
      message: 'AES-256-GCM Active',
    },
    providers: [
      {
        provider: 'gemini',
        enabled: true,
        configured: true,
        isActive: true,
        hasStoredApiKey: true,
        hasEnvApiKey: false,
        credentialSource: 'stored',
        model: 'gemini-2.5-flash',
        effectiveModel: 'gemini-2.5-flash',
        baseUrl: null,
        effectiveBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        updatedAt: new Date().toISOString(),
        lastTestedAt: null,
        lastTestStatus: null,
        lastTestMessage: null,
      },
    ],
  });
  assert.equal(settingsRes.activeProvider, 'gemini');

  const testRes = TestAiProviderResponseSchema.parse({
    provider: 'openai',
    success: false,
    latencyMs: 120,
    model: 'gpt-4.1-mini',
    message: 'Authentication failed.',
    errorCode: 'authentication_error',
  });
  assert.equal(testRes.success, false);

  const rotateRes = RotateEncryptionKeysResponseSchema.parse({
    rotatedCount: 2,
    activeKeyId: 'k2',
  });
  assert.equal(rotateRes.rotatedCount, 2);
});

