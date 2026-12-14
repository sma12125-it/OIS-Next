import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveViteBasePath } from '../../vite.config.ts';
import { normalizeApiBaseUrl, resolveApiUrl } from './apiConfig.ts';

describe('Web Deployment & API Base URL Configuration', () => {
  it('normalizes VITE_API_BASE_URL and preserves relative /api paths when unset', () => {
    assert.equal(normalizeApiBaseUrl(undefined), '');
    assert.equal(normalizeApiBaseUrl('   '), '');
    assert.equal(normalizeApiBaseUrl('https://api.ois-next.example/'), 'https://api.ois-next.example');
    assert.equal(normalizeApiBaseUrl('https://api.ois-next.example///'), 'https://api.ois-next.example');

    assert.equal(resolveApiUrl('/api/v1/health/live', ''), '/api/v1/health/live');
    assert.equal(resolveApiUrl('api/v1/chief-ai', ''), '/api/v1/chief-ai');
    assert.equal(
      resolveApiUrl('/api/v1/chief-ai', 'https://api.ois-next.example/'),
      'https://api.ois-next.example/api/v1/chief-ai',
    );
    assert.equal(
      resolveApiUrl('/api/v1/settings/ai-providers', 'https://api.ois-next.example'),
      'https://api.ois-next.example/api/v1/settings/ai-providers',
    );
  });

  it('resolves Vite base path to /OIS-Next/ for GitHub Pages and / for standard builds', () => {
    assert.equal(resolveViteBasePath('development', {}), '/');
    assert.equal(resolveViteBasePath('production', {}), '/');
    assert.equal(resolveViteBasePath('github-pages', {}), '/OIS-Next/');
    assert.equal(resolveViteBasePath('production', { GITHUB_PAGES: 'true' }), '/OIS-Next/');
    assert.equal(resolveViteBasePath('production', { VITE_BASE_PATH: 'custom-subpath' }), '/custom-subpath/');
    assert.equal(resolveViteBasePath('production', { VITE_BASE_PATH: '/OIS-Next/' }), '/OIS-Next/');
  });
});
