import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseApiEnv } from '@ois/config';
import {
  AiGatewayError,
  createAiGateway,
  createBuiltInAiProviderRegistry,
  createGeminiRestAdapter,
  createOpenAiCompatibleAdapter,
  type AiAdapterRequest,
} from './index.ts';

function makeRequest(overrides: Partial<AiAdapterRequest> = {}): AiAdapterRequest {
  return {
    requestId: 'req-adapter-1',
    model: 'test-model',
    systemPrompt: 'Strategic advisor',
    messages: [{ role: 'user', content: 'Outline operational priorities' }],
    signal: new AbortController().signal,
    ...overrides,
  };
}

function makeSseResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('OpenAI-compatible and Gemini REST provider adapters', () => {
  test('OpenAI-compatible adapter handles generate, chunked SSE stream, and HTTP error normalization', async () => {
    assert.throws(
      () =>
        createOpenAiCompatibleAdapter({
          id: 'openai',
          defaultModel: 'gpt-4.1-mini',
          baseUrl: 'https://api.openai.com/v1',
          requireApiKey: true,
        }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'configuration_error',
    );

    const adapter = createOpenAiCompatibleAdapter({
      id: 'openai',
      defaultModel: 'gpt-4.1-mini',
      baseUrl: 'https://api.example.invalid/v1',
      apiKey: 'test-key-placeholder',
      requireApiKey: true,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as { stream: boolean; messages: unknown[] };
        assert.equal(body.messages.length, 2);

        if (!body.stream) {
          return new Response(
            JSON.stringify({
              id: 'chatcmpl-1',
              model: 'gpt-4.1-mini',
              choices: [{ message: { content: 'Structured plan' }, finish_reason: 'stop' }],
              usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return makeSseResponse([
          'data: {"choices":[{"delta":{"content":"Part 1 "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"Part 2"},"finish_reason":"stop"}]}\n\n',
          'data: [DONE]\n\n',
        ]);
      },
    });

    const gen = await adapter.generate(makeRequest());
    assert.equal(gen.content, 'Structured plan');
    assert.equal(gen.usage?.totalTokens, 15);

    const streamTexts: string[] = [];
    for await (const chunk of adapter.stream(makeRequest())) {
      if (chunk.text) {
        streamTexts.push(chunk.text);
      }
    }
    assert.deepEqual(streamTexts, ['Part 1 ', 'Part 2']);

    const unauthorizedAdapter = createOpenAiCompatibleAdapter({
      id: 'openai',
      defaultModel: 'gpt-4.1-mini',
      baseUrl: 'https://api.example.invalid/v1',
      apiKey: 'bad-key',
      requireApiKey: true,
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: { message: 'Invalid token' } }), { status: 401 }),
    });

    await assert.rejects(
      () => unauthorizedAdapter.generate(makeRequest()),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'authentication_error',
    );
  });

  test('Gemini REST adapter separates systemInstruction, passes header key, and streams SSE', async () => {
    assert.throws(
      () => createGeminiRestAdapter({}),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'configuration_error',
    );

    const adapter = createGeminiRestAdapter({
      apiKey: 'gemini-placeholder-key',
      fetchImpl: async (input, init) => {
        const url = String(input);
        assert.ok(!url.includes('gemini-placeholder-key'));
        const headers = init?.headers as Record<string, string>;
        assert.equal(headers['x-goog-api-key'], 'gemini-placeholder-key');

        const body = JSON.parse(String(init?.body)) as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
        };
        assert.equal(body.systemInstruction?.parts?.[0]?.text, 'Strategic advisor');

        if (url.includes(':generateContent')) {
          return new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: 'Gemini analysis' }] }, finishReason: 'STOP' }],
              usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 4, totalTokenCount: 16 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return makeSseResponse([
          'data: {"candidates":[{"content":{"parts":[{"text":"Step 1: "}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":"Define scope."}]},"finishReason":"STOP"}]}\n\n',
        ]);
      },
    });

    const gen = await adapter.generate(makeRequest({ model: 'gemini-2.5-flash' }));
    assert.equal(gen.content, 'Gemini analysis');
    assert.equal(gen.usage?.totalTokens, 16);

    const chunks: string[] = [];
    for await (const chunk of adapter.stream(makeRequest({ model: 'gemini-2.5-flash' }))) {
      if (chunk.text) {
        chunks.push(chunk.text);
      }
    }
    assert.deepEqual(chunks, ['Step 1: ', 'Define scope.']);
  });

  test('Built-in provider registry registers mock, openai, ollama, and gemini cleanly', () => {
    const registry = createBuiltInAiProviderRegistry();
    const env = parseApiEnv({ AI_PROVIDER: 'mock' });
    const gateway = createAiGateway({ env, registry });

    assert.deepEqual(gateway.listRegisteredProviders(), ['gemini', 'mock', 'ollama', 'openai']);
    assert.equal(gateway.getActiveProvider().id, 'mock');
  });
});
