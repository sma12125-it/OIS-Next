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
