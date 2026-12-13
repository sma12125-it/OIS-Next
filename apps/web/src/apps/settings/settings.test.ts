import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as { React?: typeof React }).React = React;
import type { AiProvidersSettingsResponse } from '@ois/contracts';
import {
  EN_TRANSLATIONS,
  FA_TRANSLATIONS,
  LocaleOverrideProvider,
} from '../../i18n/index.ts';
import { SettingsApp } from './SettingsApp.tsx';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;');
}

const SAMPLE_AI_SETTINGS: AiProvidersSettingsResponse = {
  activeProvider: 'mock',
  activeProviderSource: 'default',
  persistence: {
    status: 'connected',
    persistent: true,
    message: 'Connected',
  },
  encryption: {
    configured: true,
    valid: true,
    keyId: 'k1',
    message: 'AES-256-GCM active (key ID: k1).',
  },
  providers: [
    {
      provider: 'gemini',
      enabled: true,
      configured: true,
      isActive: false,
      hasStoredApiKey: true,
      hasEnvApiKey: false,
      credentialSource: 'stored',
      model: 'gemini-2.5-flash',
      effectiveModel: 'gemini-2.5-flash',
      baseUrl: null,
      effectiveBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      updatedAt: '2026-12-13T00:00:00.000Z',
      lastTestedAt: '2026-12-13T00:01:00.000Z',
      lastTestStatus: 'ok',
      lastTestMessage: 'Connected to gemini',
    },
    {
      provider: 'ollama',
      enabled: true,
      configured: true,
      isActive: false,
      hasStoredApiKey: false,
      hasEnvApiKey: false,
      credentialSource: 'none',
      model: 'llama3.1',
      effectiveModel: 'llama3.1',
      baseUrl: 'http://localhost:11434/v1',
      effectiveBaseUrl: 'http://localhost:11434/v1',
      updatedAt: null,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
    },
    {
      provider: 'openai',
      enabled: true,
      configured: false,
      isActive: false,
      hasStoredApiKey: false,
      hasEnvApiKey: false,
      credentialSource: 'none',
      model: null,
      effectiveModel: 'gpt-4.1-mini',
      baseUrl: null,
      effectiveBaseUrl: 'https://api.openai.com/v1',
      updatedAt: null,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
    },
  ],
};

describe('SettingsApp Language & AI Provider Management UI', () => {
  it('1. renders Language selector, Color Theme, General, and Gemini/Ollama/OpenAI/Mock provider controls in English', () => {
    const html = renderToStaticMarkup(
      createElement(SettingsApp, {
        initialAiSettings: SAMPLE_AI_SETTINGS,
        skipAiSettingsFetch: true,
      }),
    );

    // Language selector
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.languageTitle'])));
    assert.ok(html.includes('>English<'));
    assert.ok(html.includes('>فارسی<'));

    // Encryption & Rotation
    assert.ok(html.includes('AES-256-GCM Active (Key ID: k1)'));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.rotateKeys'])));

    // Providers
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.mockProviderTitle'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.gemini.name'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.ollama.name'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.openai.name'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.ollamaNetworkNote'])));

    // Password inputs mask API keys and never contain stored secrets
    assert.ok(html.includes('type="password"'));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.save'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.test'])));
    assert.ok(html.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.clear'])));
  });

  it('2. renders localized Settings and honest warnings when PostgreSQL and OIS_ENCRYPTION_KEY are missing in Persian', () => {
    const degradedSettings: AiProvidersSettingsResponse = {
      ...SAMPLE_AI_SETTINGS,
      persistence: {
        status: 'unconfigured',
        persistent: false,
        message: 'DATABASE_URL is not configured.',
      },
      encryption: {
        configured: false,
        valid: false,
        keyId: null,
        message: 'OIS_ENCRYPTION_KEY is not configured.',
      },
    };

    const html = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(SettingsApp, {
          initialAiSettings: degradedSettings,
          skipAiSettingsFetch: true,
        }),
      }),
    );

    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.heading'])));
    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.persistenceWarningTitle'])));
    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.encryptionMissing'])));
    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.provider.gemini.name'])));
    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.provider.ollama.name'])));
    assert.ok(html.includes(escapeHtml(FA_TRANSLATIONS['settings.provider.openai.name'])));
  });
});
