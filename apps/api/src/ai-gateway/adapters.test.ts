import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseApiEnv } from '@ois/config';
import {
  AiGatewayError,
  buildGeminiModelPath,
  createAiGateway,
  createBuiltInAiProviderRegistry,
  createGeminiRestAdapter,
  createOpenAiCompatibleAdapter,
  listGeminiModels,
  normalizeGeminiBaseUrl,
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

describe('Gemini live model discovery, path construction, error classification, and streaming resilience', () => {
  test('normalizes Gemini baseUrl and builds valid model endpoints without double models/ prefix', () => {
    assert.equal(
      normalizeGeminiBaseUrl('https://generativelanguage.googleapis.com'),
      'https://generativelanguage.googleapis.com/v1beta',
    );
    assert.equal(
      normalizeGeminiBaseUrl('https://generativelanguage.googleapis.com/v1beta/'),
      'https://generativelanguage.googleapis.com/v1beta',
    );
    assert.equal(
      normalizeGeminiBaseUrl('https://generativelanguage.googleapis.com/v1beta/models'),
      'https://generativelanguage.googleapis.com/v1beta',
    );
    assert.equal(buildGeminiModelPath('models/gemini-2.5-flash'), 'models/gemini-2.5-flash');
    assert.equal(buildGeminiModelPath('gemini-2.5-flash'), 'models/gemini-2.5-flash');
  });

  test('listGeminiModels paginates Google API, handles empty lists, sends header key only, and classifies compatible vs incompatible models', async () => {
    await assert.rejects(
      () => listGeminiModels({ apiKey: '' }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'api_key_missing',
    );

    const emptyResult = await listGeminiModels({
      apiKey: 'AIzaTestEmptyListKey',
      fetchImpl: async () => new Response(JSON.stringify({ models: [] }), { status: 200 }),
    });
    assert.equal(emptyResult.totalCount, 0);
    assert.equal(emptyResult.compatibleCount, 0);
    assert.deepEqual(emptyResult.models, []);

    const seenUrls: string[] = [];
    const seenKeys: string[] = [];
    const result = await listGeminiModels({
      apiKey: 'AIzaTestDiscoveryKey123',
      baseUrl: 'https://generativelanguage.googleapis.com',
      fetchImpl: async (input, init) => {
        const url = String(input);
        seenUrls.push(url);
        const headers = init?.headers as Record<string, string>;
        seenKeys.push(headers['x-goog-api-key'] ?? '');
        assert.ok(!url.includes('AIzaTestDiscoveryKey123'));

        if (!url.includes('pageToken=')) {
          return new Response(
            JSON.stringify({
              models: [
                {
                  name: 'models/gemini-2.5-flash',
                  displayName: 'Gemini 2.5 Flash',
                  description: 'Fast multimodal model',
                  supportedGenerationMethods: ['generateContent', 'countTokens'],
                  inputTokenLimit: 1048576,
                  outputTokenLimit: 65536,
                },
                {
                  name: 'models/text-embedding-004',
                  displayName: 'Text Embedding 004',
                  supportedGenerationMethods: ['embedContent'],
                  inputTokenLimit: 2048,
                },
                {
                  name: 'models/gemini-live-2.5-flash',
                  displayName: 'Gemini Live',
                  supportedGenerationMethods: ['bidiGenerateContent'],
                },
              ],
              nextPageToken: 'page-2',
            }),
            { status: 200 },
          );
        }

        return new Response(
          JSON.stringify({
            models: [
              {
                name: 'models/gemini-2.5-pro',
                displayName: 'Gemini 2.5 Pro',
                supportedGenerationMethods: ['generateContent', 'countTokens'],
                inputTokenLimit: 1048576,
                outputTokenLimit: 65536,
              },
              {
                name: 'models/imagen-3.0-generate-002',
                displayName: 'Imagen 3',
                supportedGenerationMethods: ['predict'],
              },
              {
                name: 'models/gemini-2.5-flash-preview-tts',
                displayName: 'Gemini 2.5 Flash TTS',
                supportedGenerationMethods: ['generateContent'],
              },
            ],
          }),
          { status: 200 },
        );
      },
    });

    assert.equal(seenUrls.length, 2);
    assert.equal(seenUrls[0], 'https://generativelanguage.googleapis.com/v1beta/models');
    assert.equal(
      seenUrls[1],
      'https://generativelanguage.googleapis.com/v1beta/models?pageToken=page-2',
    );
    assert.deepEqual(seenKeys, ['AIzaTestDiscoveryKey123', 'AIzaTestDiscoveryKey123']);
    assert.equal(result.totalCount, 6);
    assert.equal(result.compatibleCount, 2);
    assert.equal(result.models.find((m) => m.id === 'models/gemini-2.5-flash')?.compatible, true);
    assert.equal(result.models.find((m) => m.id === 'models/gemini-2.5-pro')?.compatible, true);
    assert.equal(result.models.find((m) => m.id === 'models/text-embedding-004')?.compatible, false);
    assert.equal(result.models.find((m) => m.id === 'models/gemini-live-2.5-flash')?.compatible, false);
    assert.equal(
      result.models.find((m) => m.id === 'models/imagen-3.0-generate-002')?.compatible,
      false,
    );
    assert.equal(
      result.models.find((m) => m.id === 'models/gemini-2.5-flash-preview-tts')?.compatible,
      false,
    );
  });

  test('listGeminiModels classifies auth, permission, quota, rate limit, network, timeout, and malformed Google responses cleanly', async () => {
    const cases: Array<{
      name: string;
      status: number;
      body: string;
      expectedCode: string;
    }> = [
      {
        name: '400 API_KEY_INVALID',
        status: 400,
        body: JSON.stringify({
          error: {
            code: 400,
            message: 'API key not valid. Please pass a valid API key.',
            status: 'INVALID_ARGUMENT',
            details: [{ reason: 'API_KEY_INVALID' }],
          },
        }),
        expectedCode: 'authentication_error',
      },
      {
        name: '401 UNAUTHENTICATED',
        status: 401,
        body: JSON.stringify({
          error: {
            code: 401,
            message: 'Request had invalid authentication credentials.',
            status: 'UNAUTHENTICATED',
          },
        }),
        expectedCode: 'authentication_error',
      },
      {
        name: '403 PERMISSION_DENIED',
        status: 403,
        body: JSON.stringify({
          error: {
            code: 403,
            message: 'Generative Language API has not been used in project.',
            status: 'PERMISSION_DENIED',
          },
        }),
        expectedCode: 'permission_denied',
      },
      {
        name: '429 quota exceeded',
        status: 429,
        body: JSON.stringify({
          error: {
            code: 429,
            message: 'You exceeded your current quota, please check your plan and billing details.',
            status: 'RESOURCE_EXHAUSTED',
          },
        }),
        expectedCode: 'quota_exceeded',
      },
      {
        name: '429 rate limited',
        status: 429,
        body: JSON.stringify({
          error: {
            code: 429,
            message: 'Too many requests per minute.',
            status: 'RESOURCE_EXHAUSTED',
          },
        }),
        expectedCode: 'rate_limited',
      },
    ];

    for (const c of cases) {
      await assert.rejects(
        () =>
          listGeminiModels({
            apiKey: 'AIzaSecretKeyShouldNotLeak',
            fetchImpl: async () => new Response(c.body, { status: c.status }),
          }),
        (err: unknown) =>
          err instanceof AiGatewayError &&
          err.code === c.expectedCode &&
          !err.message.includes('AIzaSecretKeyShouldNotLeak'),
        c.name,
      );
    }

    await assert.rejects(
      () =>
        listGeminiModels({
          apiKey: 'AIzaSecretKey',
          fetchImpl: async () => {
            throw new TypeError('fetch failed');
          },
        }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'provider_unavailable',
    );

    await assert.rejects(
      () =>
        listGeminiModels({
          apiKey: 'AIzaSecretKey',
          timeoutMs: 15,
          fetchImpl: (_input, init) =>
            new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener(
                'abort',
                () => reject(init.signal?.reason ?? new DOMException('Timed out', 'TimeoutError')),
                { once: true },
              );
            }),
        }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'timeout',
    );

    await assert.rejects(
      () =>
        listGeminiModels({
          apiKey: 'AIzaSecretKey',
          fetchImpl: async () => new Response('<html>bad gateway</html>', { status: 200 }),
        }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'provider_error',
    );

    await assert.rejects(
      () =>
        listGeminiModels({
          apiKey: 'AIzaSecretKey',
          fetchImpl: async () => new Response(JSON.stringify({ unexpected: true }), { status: 200 }),
        }),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'provider_error',
    );
  });

  test('Gemini generate and stream verify exact URL/payload, incremental chunks, safety blocks, multi-line/SSE errors, and AbortSignal cancellation', async () => {
    let requestedGenerateUrl = '';
    let requestedStreamUrl = '';
    let capturedStreamBody: Record<string, unknown> | null = null;
    let capturedStreamHeaders: Record<string, string> | null = null;

    const adapter = createGeminiRestAdapter({
      apiKey: 'AIzaStreamTestKey',
      fetchImpl: async (input, init) => {
        const url = String(input);
        assert.ok(!url.includes('AIzaStreamTestKey'));
        const hdrs = (init?.headers ?? {}) as Record<string, string>;

        if (url.includes(':generateContent')) {
          requestedGenerateUrl = url;
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [
                      { text: 'internal reasoning', thought: true },
                      { text: 'Final answer' },
                    ],
                  },
                  finishReason: 'STOP',
                },
              ],
            }),
            { status: 200 },
          );
        }

        requestedStreamUrl = url;
        capturedStreamHeaders = hdrs;
        capturedStreamBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        // Split SSE line across chunks + multi-line data event + EOF flush without trailing newline
        return makeSseResponse([
          'data: {"candidates":[{"content":{"parts":[{"te',
          'xt":"Chunk A "}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":"Chunk B"}]},"finishReason":"STOP"}]}',
        ]);
      },
    });

    const gen = await adapter.generate(makeRequest({ model: 'models/gemini-2.5-flash' }));
    assert.equal(
      requestedGenerateUrl,
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    assert.equal(gen.content, 'Final answer');

    const streamed: string[] = [];
    for await (const chunk of adapter.stream(
      makeRequest({
        model: 'models/gemini-2.5-flash',
        temperature: 0.25,
        maxTokens: 256,
        messages: [
          { role: 'user', content: 'Initial turn' },
          { role: 'assistant', content: 'Prior answer' },
          { role: 'user', content: 'Follow-up turn' },
        ],
      }),
    )) {
      if (chunk.text) {
        streamed.push(chunk.text);
      }
    }
    assert.equal(
      requestedStreamUrl,
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    );
    assert.equal((capturedStreamHeaders as Record<string, string> | null)?.['x-goog-api-key'], 'AIzaStreamTestKey');
    assert.deepEqual(capturedStreamBody, {
      systemInstruction: { parts: [{ text: 'Strategic advisor' }] },
      contents: [
        { role: 'user', parts: [{ text: 'Initial turn' }] },
        { role: 'model', parts: [{ text: 'Prior answer' }] },
        { role: 'user', parts: [{ text: 'Follow-up turn' }] },
      ],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 256,
      },
    });
    assert.deepEqual(streamed, ['Chunk A ', 'Chunk B']);

    // Safety-blocked generate (promptFeedback + candidate finishReason SAFETY)
    const blockedAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 }),
    });
    await assert.rejects(
      () => blockedAdapter.generate(makeRequest({ model: 'models/gemini-2.5-flash' })),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'provider_error',
    );

    const candidateSafetyStream = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        makeSseResponse(['data: {"candidates":[{"finishReason":"SAFETY"}]}\n\n']),
    });
    await assert.rejects(
      async () => {
        for await (const _chunk of candidateSafetyStream.stream(
          makeRequest({ model: 'models/gemini-2.5-flash' }),
        )) {
          // consume
        }
      },
      (err: unknown) =>
        err instanceof AiGatewayError &&
        err.code === 'provider_error' &&
        err.message.includes('SAFETY'),
    );

    // 404 model_not_found & mid-stream SSE JSON error & multi-line JSON error
    const notFoundAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 404,
              message: 'models/gemini-retired is not found for API version v1beta.',
              status: 'NOT_FOUND',
            },
          }),
          { status: 404 },
        ),
    });
    await assert.rejects(
      () => notFoundAdapter.generate(makeRequest({ model: 'models/gemini-retired' })),
      (err: unknown) => err instanceof AiGatewayError && err.code === 'model_not_found',
    );

    const midStreamErrAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        makeSseResponse([
          'data: {"candidates":[{"content":{"parts":[{"text":"Partial "}]}}]}\n\n',
          'data: {"error":{"code":429,"message":"Quota exceeded mid-stream","status":"RESOURCE_EXHAUSTED"}}\n\n',
        ]),
    });
    await assert.rejects(
      async () => {
        for await (const _chunk of midStreamErrAdapter.stream(
          makeRequest({ model: 'models/gemini-2.5-flash' }),
        )) {
          // consume
        }
      },
      (err: unknown) => err instanceof AiGatewayError && err.code === 'quota_exceeded',
    );

    const multiLineJsonErrAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        makeSseResponse([
          '{\n',
          '  "error": {\n',
          '    "code": 403,\n',
          '    "message": "Permission denied in multi-line body",\n',
          '    "status": "PERMISSION_DENIED"\n',
          '  }\n',
          '}\n',
        ]),
    });
    await assert.rejects(
      async () => {
        for await (const _chunk of multiLineJsonErrAdapter.stream(
          makeRequest({ model: 'models/gemini-2.5-flash' }),
        )) {
          // consume
        }
      },
      (err: unknown) => err instanceof AiGatewayError && err.code === 'permission_denied',
    );

    // Empty stream without any text
    const emptyStreamAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async () =>
        makeSseResponse(['data: {"candidates":[{"finishReason":"STOP"}]}\n\n']),
    });
    await assert.rejects(
      async () => {
        for await (const _chunk of emptyStreamAdapter.stream(
          makeRequest({ model: 'models/gemini-2.5-flash' }),
        )) {
          // consume
        }
      },
      (err: unknown) => err instanceof AiGatewayError && err.code === 'provider_error',
    );

    // Caller AbortSignal cancellation during stream via AiGateway
    const cancelController = new AbortController();
    const encoder = new TextEncoder();
    const slowCancelAdapter = createGeminiRestAdapter({
      apiKey: 'AIzaKey',
      fetchImpl: async (_input, init) => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              encoder.encode('data: {"candidates":[{"content":{"parts":[{"text":"First "}]}}]}\n\n'),
            );
            init?.signal?.addEventListener(
              'abort',
              () => {
                controller.error(
                  init.signal?.reason ?? new DOMException('Aborted', 'AbortError'),
                );
              },
              { once: true },
            );
          },
        });
        return new Response(stream, { status: 200 });
      },
    });
    const cancelGateway = createAiGateway({
      env: parseApiEnv({ AI_PROVIDER: 'gemini', AI_TIMEOUT_MS: '5000' }),
      adapters: { gemini: slowCancelAdapter },
    });
    const receivedBeforeCancel: string[] = [];
    await assert.rejects(
      async () => {
        for await (const ev of cancelGateway.stream({
          model: 'models/gemini-2.5-flash',
          messages: [{ role: 'user', content: 'Stream and cancel' }],
          signal: cancelController.signal,
        })) {
          if (ev.type === 'delta') {
            receivedBeforeCancel.push(ev.text);
            cancelController.abort();
          }
        }
      },
      (err: unknown) => err instanceof AiGatewayError && err.code === 'aborted',
    );
    assert.deepEqual(receivedBeforeCancel, ['First ']);
  });
});
