import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import { parseApiEnv } from '@ois/config';
import {
  AiGatewayError,
  AiProviderRegistry,
  createAiGateway,
  createMockAiAdapter,
  type AiProviderAdapter,
  type AiStreamEvent,
} from './index.ts';

describe('AI Gateway provider registry and selection', () => {
  test('selects the configured mock provider by default and exposes safe summary', () => {
    const env = parseApiEnv({});
    const gateway = createAiGateway({ env });

    const active = gateway.getActiveProvider();
    assert.equal(active.id, 'mock');
    assert.equal(active.defaultModel, 'mock-ois-v1');
    assert.equal(active.capabilities.streaming, true);
    assert.deepEqual(gateway.listRegisteredProviders(), ['mock']);
  });

  test('selects a custom registered adapter via AI_PROVIDER configuration', async () => {
    const customAdapter: AiProviderAdapter = {
      id: 'local-custom',
      defaultModel: 'custom-model-1',
      capabilities: {
        streaming: true,
        systemPrompt: true,
        supportsModelOverride: true,
      },
      async generate(request) {
        return {
          content: `custom:${request.model}:${request.messages[0]?.content}`,
          finishReason: 'stop',
        };
      },
      async *stream(request) {
        yield { text: `stream:${request.model}` };
        yield { finishReason: 'stop' };
      },
    };

    const registry = new AiProviderRegistry();
    registry.register('local-custom', () => customAdapter);

    const env = parseApiEnv({ AI_PROVIDER: 'local-custom' });
    const gateway = createAiGateway({ env, registry });

    const response = await gateway.generate({
      messages: [{ role: 'user', content: 'hello gateway' }],
    });

    assert.equal(response.provider, 'local-custom');
    assert.equal(response.model, 'custom-model-1');
    assert.equal(response.content, 'custom:custom-model-1:hello gateway');
  });

  test('throws configuration_error for unregistered AI_PROVIDER', () => {
    const env = parseApiEnv({ AI_PROVIDER: 'unknown-vendor' });

    assert.throws(
      () => createAiGateway({ env }),
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'configuration_error' &&
        error.provider === 'unknown-vendor',
    );
  });
});

describe('AI Gateway request validation and generate delegation', () => {
  test('delegates valid requests and respects model override and systemPrompt', async () => {
    const env = parseApiEnv({ AI_DEFAULT_MODEL: 'configured-default' });
    const gateway = createAiGateway({ env });

    const defaultModelRes = await gateway.generate({
      requestId: 'req-1',
      systemPrompt: 'Enterprise advisor',
      messages: [{ role: 'user', content: 'Design initial operating model' }],
    });

    assert.equal(defaultModelRes.id, 'mock-res-req-1');
    assert.equal(defaultModelRes.provider, 'mock');
    assert.equal(defaultModelRes.model, 'configured-default');
    assert.equal(defaultModelRes.finishReason, 'stop');
    assert.match(defaultModelRes.content, /configured-default/);
    assert.match(defaultModelRes.content, /Enterprise advisor/);
    assert.ok((defaultModelRes.usage?.totalTokens ?? 0) > 0);

    const overrideRes = await gateway.generate({
      model: 'override-model',
      messages: [{ role: 'user', content: 'Check override' }],
    });
    assert.equal(overrideRes.model, 'override-model');
  });

  test('rejects invalid requests with invalid_request error code', async () => {
    const gateway = createAiGateway({ env: parseApiEnv({}) });

    await assert.rejects(
      () => gateway.generate({ messages: [] }),
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'invalid_request' &&
        error.statusCode === 400,
    );

    await assert.rejects(
      () => gateway.generate({ messages: [{ role: 'user', content: '   ' }] }),
      (error: unknown) => error instanceof AiGatewayError && error.code === 'invalid_request',
    );
  });

  test('rejects model override when adapter does not support overrides', async () => {
    const gateway = createAiGateway({
      env: parseApiEnv({}),
      adapters: {
        mock: createMockAiAdapter({
          capabilities: { supportsModelOverride: false },
        }),
      },
    });

    await assert.rejects(
      () =>
        gateway.generate({
          model: 'disallowed-model',
          messages: [{ role: 'user', content: 'hello' }],
        }),
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'invalid_request' &&
        error.provider === 'mock',
    );
  });
});

describe('AI Gateway SSE-compatible streaming', () => {
  test('emits start, indexed delta chunks, and completed events in order', async () => {
    const gateway = createAiGateway({
      env: parseApiEnv({}),
      adapters: {
        mock: createMockAiAdapter({
          streamChunks: ['One ', 'two ', 'three.'],
        }),
      },
    });

    const events: AiStreamEvent[] = [];
    for await (const event of gateway.stream({
      requestId: 'stream-1',
      messages: [{ role: 'user', content: 'Stream test' }],
    })) {
      events.push(event);
    }

    assert.equal(events.length, 5);
    assert.deepEqual(events[0], {
      type: 'start',
      id: 'stream-1',
      provider: 'mock',
      model: 'mock-ois-v1',
    });
    assert.deepEqual(events[1], { type: 'delta', id: 'stream-1', text: 'One ', index: 0 });
    assert.deepEqual(events[2], { type: 'delta', id: 'stream-1', text: 'two ', index: 1 });
    assert.deepEqual(events[3], { type: 'delta', id: 'stream-1', text: 'three.', index: 2 });
    assert.equal(events[4]?.type, 'completed');
    if (events[4]?.type === 'completed') {
      assert.equal(events[4].content, 'One two three.');
      assert.equal(events[4].finishReason, 'stop');
      assert.equal(events[4].provider, 'mock');
    }
  });

  test('rejects streaming when adapter declares streaming capability false', async () => {
    const gateway = createAiGateway({
      env: parseApiEnv({}),
      adapters: {
        mock: createMockAiAdapter({
          capabilities: { streaming: false },
        }),
      },
    });

    await assert.rejects(
      async () => {
        for await (const _event of gateway.stream({
          messages: [{ role: 'user', content: 'No stream' }],
        })) {
          // should not emit
        }
      },
      (error: unknown) => error instanceof AiGatewayError && error.code === 'configuration_error',
    );
  });
});

describe('AI Gateway timeouts, cancellation, and error normalization', () => {
  test('enforces timeout on generate and stream calls', async () => {
    const slowGateway = createAiGateway({
      env: parseApiEnv({ AI_TIMEOUT_MS: '20' }),
      adapters: {
        mock: createMockAiAdapter({
          delayMs: 120,
        }),
      },
    });

    await assert.rejects(
      () =>
        slowGateway.generate({
          messages: [{ role: 'user', content: 'Too slow' }],
        }),
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'timeout' &&
        error.retryable === true &&
        error.provider === 'mock',
    );

    const slowStreamGateway = createAiGateway({
      env: parseApiEnv({ AI_TIMEOUT_MS: '25' }),
      adapters: {
        mock: createMockAiAdapter({
          streamChunks: ['chunk-1', 'chunk-2'],
          chunkDelayMs: 60,
        }),
      },
    });

    await assert.rejects(
      async () => {
        for await (const _event of slowStreamGateway.stream({
          messages: [{ role: 'user', content: 'Stream timeout' }],
        })) {
          // wait for timeout
        }
      },
      (error: unknown) => error instanceof AiGatewayError && error.code === 'timeout',
    );
  });

  test('propagates caller AbortSignal cancellation for generate and stream', async () => {
    const gateway = createAiGateway({
      env: parseApiEnv({ AI_TIMEOUT_MS: '5000' }),
      adapters: {
        mock: createMockAiAdapter({
          delayMs: 100,
        }),
      },
    });

    const controller = new AbortController();
    setTimeout(() => controller.abort(), 15);

    await assert.rejects(
      () =>
        gateway.generate({
          messages: [{ role: 'user', content: 'Cancel me' }],
          signal: controller.signal,
        }),
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'aborted' &&
        error.retryable === false,
    );

    const streamController = new AbortController();
    const streamGateway = createAiGateway({
      env: parseApiEnv({ AI_TIMEOUT_MS: '5000' }),
      adapters: {
        mock: createMockAiAdapter({
          streamChunks: ['first', 'second', 'third'],
          chunkDelayMs: 25,
        }),
      },
    });

    const seenDeltas: string[] = [];
    await assert.rejects(
      async () => {
        for await (const event of streamGateway.stream({
          messages: [{ role: 'user', content: 'Cancel stream' }],
          signal: streamController.signal,
        })) {
          if (event.type === 'delta') {
            seenDeltas.push(event.text);
            streamController.abort();
          }
        }
      },
      (error: unknown) => error instanceof AiGatewayError && error.code === 'aborted',
    );

    assert.deepEqual(seenDeltas, ['first']);
  });

  test('normalizes raw vendor errors and preserves typed gateway errors safely', async () => {
    const rawFailureGateway = createAiGateway({
      env: parseApiEnv({}),
      adapters: {
        mock: createMockAiAdapter({
          failWith: new Error('Unexpected upstream socket reset'),
        }),
      },
    });

    await assert.rejects(
      () =>
        rawFailureGateway.generate({
          messages: [{ role: 'user', content: 'Trigger raw error' }],
        }),
      (error: unknown) => {
        assert.ok(error instanceof AiGatewayError);
        assert.equal(error.code, 'provider_error');
        assert.equal(error.provider, 'mock');
        assert.deepEqual(error.toSafeJSON(), {
          code: 'provider_error',
          message: 'Unexpected upstream socket reset',
          provider: 'mock',
          retryable: false,
        });
        return true;
      },
    );

    const rateLimitedGateway = createAiGateway({
      env: parseApiEnv({}),
      adapters: {
        mock: createMockAiAdapter({
          streamChunks: ['alpha', 'beta'],
          failAfterChunks: 1,
          failWith: new AiGatewayError({
            code: 'rate_limited',
            message: 'Upstream quota exceeded.',
          }),
        }),
      },
    });

    const received: AiStreamEvent[] = [];
    await assert.rejects(
      async () => {
        for await (const event of rateLimitedGateway.stream({
          messages: [{ role: 'user', content: 'Trigger mid-stream error' }],
        })) {
          received.push(event);
        }
      },
      (error: unknown) =>
        error instanceof AiGatewayError &&
        error.code === 'rate_limited' &&
        error.retryable === true &&
        error.provider === 'mock',
    );

    assert.equal(received.length, 2);
    assert.equal(received[0]?.type, 'start');
    assert.equal(received[1]?.type, 'delta');
  });
});
