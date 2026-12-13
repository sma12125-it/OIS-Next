import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiEnvSchema, parseApiEnv } from './env.ts';

test('accepts valid degraded HTTP status codes 424 and 503', () => {
  assert.equal(parseApiEnv({ HEALTH_DEGRADED_STATUS_CODE: '424' }).HEALTH_DEGRADED_STATUS_CODE, 424);
  assert.equal(parseApiEnv({ HEALTH_DEGRADED_STATUS_CODE: '503' }).HEALTH_DEGRADED_STATUS_CODE, 503);
});

test('rejects invalid degraded HTTP status codes 200, 399, and 600', () => {
  assert.equal(
    ApiEnvSchema.safeParse({ HEALTH_DEGRADED_STATUS_CODE: '200' }).success,
    false,
  );
  assert.equal(
    ApiEnvSchema.safeParse({ HEALTH_DEGRADED_STATUS_CODE: '399' }).success,
    false,
  );
  assert.equal(
    ApiEnvSchema.safeParse({ HEALTH_DEGRADED_STATUS_CODE: '600' }).success,
    false,
  );

  assert.throws(() => parseApiEnv({ HEALTH_DEGRADED_STATUS_CODE: '200' }));
  assert.throws(() => parseApiEnv({ HEALTH_DEGRADED_STATUS_CODE: '399' }));
  assert.throws(() => parseApiEnv({ HEALTH_DEGRADED_STATUS_CODE: '600' }));
});

test('preserves standard 503 default and AI Studio 424 default with explicit override precedence', () => {
  assert.equal(parseApiEnv({}).HEALTH_DEGRADED_STATUS_CODE, 503);

  assert.equal(
    parseApiEnv({ APPLET_ID: 'app-id', NGINX_PORT: '8080' }).HEALTH_DEGRADED_STATUS_CODE,
    424,
  );

  assert.equal(
    parseApiEnv({
      APPLET_ID: 'app-id',
      NGINX_PORT: '8080',
      HEALTH_DEGRADED_STATUS_CODE: '503',
    }).HEALTH_DEGRADED_STATUS_CODE,
    503,
  );
});

test('parses AI Gateway defaults and normalizes provider selection', () => {
  const defaults = parseApiEnv({});
  assert.equal(defaults.AI_PROVIDER, 'mock');
  assert.equal(defaults.AI_TIMEOUT_MS, 30_000);
  assert.equal(defaults.AI_DEFAULT_MODEL, undefined);
  assert.equal(defaults.AI_API_KEY, undefined);

  const configured = parseApiEnv({
    AI_PROVIDER: '  OpenAI ',
    AI_DEFAULT_MODEL: 'gpt-4.1-mini',
    AI_TIMEOUT_MS: '15000',
    AI_OPENAI_API_KEY: 'sk-test-placeholder',
    AI_OPENAI_BASE_URL: 'https://api.example.invalid/v1',
  });
  assert.equal(configured.AI_PROVIDER, 'openai');
  assert.equal(configured.AI_DEFAULT_MODEL, 'gpt-4.1-mini');
  assert.equal(configured.AI_TIMEOUT_MS, 15_000);
  assert.equal(configured.AI_OPENAI_API_KEY, 'sk-test-placeholder');
  assert.equal(configured.AI_OPENAI_BASE_URL, 'https://api.example.invalid/v1');
});

test('treats blank optional AI env vars as undefined and rejects invalid timeout or base URL', () => {
  const blankVars = parseApiEnv({
    AI_PROVIDER: '   ',
    AI_DEFAULT_MODEL: '',
    AI_TIMEOUT_MS: '  ',
    AI_API_KEY: '',
    AI_BASE_URL: '   ',
  });
  assert.equal(blankVars.AI_PROVIDER, 'mock');
  assert.equal(blankVars.AI_TIMEOUT_MS, 30_000);
  assert.equal(blankVars.AI_DEFAULT_MODEL, undefined);
  assert.equal(blankVars.AI_API_KEY, undefined);
  assert.equal(blankVars.AI_BASE_URL, undefined);

  assert.throws(() => parseApiEnv({ AI_TIMEOUT_MS: '0' }));
  assert.throws(() => parseApiEnv({ AI_TIMEOUT_MS: '-10' }));
  assert.throws(() => parseApiEnv({ AI_TIMEOUT_MS: 'abc' }));
  assert.throws(() => parseApiEnv({ AI_BASE_URL: 'not-a-valid-url' }));
});

test('parses server-side encryption configuration variables and trims blanks', () => {
  const defaults = parseApiEnv({});
  assert.equal(defaults.OIS_ENCRYPTION_KEY, undefined);
  assert.equal(defaults.OIS_ENCRYPTION_KEY_ID, undefined);
  assert.equal(defaults.OIS_ENCRYPTION_PREVIOUS_KEYS, undefined);

  const blank = parseApiEnv({
    OIS_ENCRYPTION_KEY: '   ',
    OIS_ENCRYPTION_KEY_ID: '  ',
    OIS_ENCRYPTION_PREVIOUS_KEYS: '  ',
  });
  assert.equal(blank.OIS_ENCRYPTION_KEY, undefined);
  assert.equal(blank.OIS_ENCRYPTION_KEY_ID, undefined);
  assert.equal(blank.OIS_ENCRYPTION_PREVIOUS_KEYS, undefined);

  const configured = parseApiEnv({
    OIS_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    OIS_ENCRYPTION_KEY_ID: '  k2 ',
    OIS_ENCRYPTION_PREVIOUS_KEYS: 'k1=fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
  });
  assert.equal(
    configured.OIS_ENCRYPTION_KEY,
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  );
  assert.equal(configured.OIS_ENCRYPTION_KEY_ID, 'k2');
  assert.equal(
    configured.OIS_ENCRYPTION_PREVIOUS_KEYS,
    'k1=fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
  );
});

