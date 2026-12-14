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

  it('3. renders live Gemini model selector, capability/token metadata, incompatible models separation, and retired-model warning without hardcoded Gemini list', () => {
    // No Gemini API key -> prompts user to save key before loading models, and has no hardcoded Gemini datalist
    const noKeySettings: AiProvidersSettingsResponse = {
      ...SAMPLE_AI_SETTINGS,
      providers: SAMPLE_AI_SETTINGS.providers.map((p) =>
        p.provider === 'gemini'
          ? {
              ...p,
              configured: false,
              hasStoredApiKey: false,
              credentialSource: 'none',
              model: null,
            }
          : p,
      ),
    };
    const noKeyHtml = renderToStaticMarkup(
      createElement(SettingsApp, {
        initialAiSettings: noKeySettings,
        skipAiSettingsFetch: true,
      }),
    );
    assert.ok(noKeyHtml.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.geminiKeyRequiredHint'])));
    assert.ok(!noKeyHtml.includes('ai-models-list-gemini'));

    const noKeyFaHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(SettingsApp, {
          initialAiSettings: noKeySettings,
          skipAiSettingsFetch: true,
        }),
      }),
    );
    assert.ok(noKeyFaHtml.includes(escapeHtml(FA_TRANSLATIONS['settings.provider.geminiKeyRequiredHint'])));

    const emptyCompatibleHtml = renderToStaticMarkup(
      createElement(SettingsApp, {
        initialAiSettings: SAMPLE_AI_SETTINGS,
        initialGeminiModels: {
          provider: 'gemini',
          fetchedAt: '2026-12-13T00:00:00.000Z',
          compatibleCount: 0,
          totalCount: 1,
          models: [
            {
              id: 'models/embedding-001',
              displayName: 'Embedding 001',
              description: null,
              supportedMethods: ['embedContent'],
              inputTokenLimit: 2048,
              outputTokenLimit: null,
              compatible: false,
              incompatibilityReason: 'Does not support generateContent text generation.',
            },
          ],
        },
        defaultGeminiPickerOpen: true,
        skipAiSettingsFetch: true,
      }),
    );
    assert.ok(emptyCompatibleHtml.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.geminiNoCompatible'])));

    const discoveredModels = {
      provider: 'gemini' as const,
      fetchedAt: '2026-12-13T00:00:00.000Z',
      compatibleCount: 2,
      totalCount: 3,
      models: [
        {
          id: 'models/gemini-2.5-flash',
          displayName: 'Gemini 2.5 Flash',
          description: 'Fast and versatile text & multimodal generation model.',
          supportedMethods: ['generateContent', 'countTokens'],
          inputTokenLimit: 1048576,
          outputTokenLimit: 65536,
          compatible: true,
          incompatibilityReason: null,
        },
        {
          id: 'models/gemini-2.5-pro',
          displayName: 'Gemini 2.5 Pro',
          description: 'Deep reasoning model.',
          supportedMethods: ['generateContent'],
          inputTokenLimit: 2097152,
          outputTokenLimit: 65536,
          compatible: true,
          incompatibilityReason: null,
        },
        {
          id: 'models/embedding-001',
          displayName: 'Embedding 001',
          description: null,
          supportedMethods: ['embedContent'],
          inputTokenLimit: 2048,
          outputTokenLimit: null,
          compatible: false,
          incompatibilityReason: 'Does not support generateContent text generation.',
        },
      ],
    };

    // Compatible selected model with open searchable picker
    const liveHtml = renderToStaticMarkup(
      createElement(SettingsApp, {
        initialAiSettings: SAMPLE_AI_SETTINGS,
        initialGeminiModels: discoveredModels,
        defaultGeminiPickerOpen: true,
        skipAiSettingsFetch: true,
      }),
    );
    assert.ok(liveHtml.includes('Gemini 2.5 Flash'));
    assert.ok(liveHtml.includes('models/gemini-2.5-flash'));
    assert.ok(liveHtml.includes('models/gemini-2.5-pro'));
    assert.ok(liveHtml.includes('1,048,576'));
    assert.ok(liveHtml.includes('65,536'));
    assert.ok(liveHtml.includes('generateContent'));
    assert.ok(liveHtml.includes(escapeHtml(EN_TRANSLATIONS['settings.provider.geminiSearchPlaceholder'])));
    // Incompatible model is separated from the primary compatible listbox
    assert.ok(liveHtml.includes('Incompatible / non-text models (1)'));
    assert.ok(!liveHtml.includes('role="option" aria-selected="false"><div class="flex items-center justify-between gap-2"><span class="text-xs font-medium text-ois-text truncate">Embedding 001'));

    // Retired/unavailable stored model triggers explicit warning in both EN and FA
    const retiredSettings: AiProvidersSettingsResponse = {
      ...SAMPLE_AI_SETTINGS,
      providers: SAMPLE_AI_SETTINGS.providers.map((p) =>
        p.provider === 'gemini' ? { ...p, model: 'models/gemini-1.0-retired' } : p,
      ),
    };
    const retiredFaHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(SettingsApp, {
          initialAiSettings: retiredSettings,
          initialGeminiModels: discoveredModels,
          skipAiSettingsFetch: true,
        }),
      }),
    );
    assert.ok(retiredFaHtml.includes('models/gemini-1.0-retired'));
    assert.ok(retiredFaHtml.includes('در دسترس نیست یا سازگار نیست'));

    // Refresh failure preserves the existing selected model, previous discovered metadata, and avoids false retired-model warnings
    const refreshErrorHtml = renderToStaticMarkup(
      createElement(SettingsApp, {
        initialAiSettings: {
          ...SAMPLE_AI_SETTINGS,
          providers: SAMPLE_AI_SETTINGS.providers.map((p) =>
            p.provider === 'gemini' ? { ...p, model: 'models/gemini-2.5-flash' } : p,
          ),
        },
        initialGeminiModels: discoveredModels,
        initialGeminiDiscoveryError: EN_TRANSLATIONS['errors.provider_unavailable'],
        skipAiSettingsFetch: true,
      }),
    );
    assert.ok(refreshErrorHtml.includes(escapeHtml(EN_TRANSLATIONS['errors.provider_unavailable'])));
    assert.ok(refreshErrorHtml.includes('Gemini 2.5 Flash'));
    assert.ok(refreshErrorHtml.includes('models/gemini-2.5-flash'));
    assert.ok(!refreshErrorHtml.includes('not available or incompatible'));
  });

  it('4. filters compatible Gemini models case-insensitively by ID, display name, and description', async () => {
    const { filterCompatibleGeminiModels, findGeminiModelBySelection } = await import(
      './SettingsApp.tsx'
    );
    const models = [
      {
        id: 'models/gemini-2.5-flash',
        displayName: 'Gemini 2.5 Flash',
        description: 'Low-latency reasoning',
        supportedMethods: ['generateContent'],
        inputTokenLimit: 1048576,
        outputTokenLimit: 65536,
        compatible: true,
        incompatibilityReason: null,
      },
      {
        id: 'models/gemini-2.5-pro',
        displayName: 'Gemini 2.5 Pro',
        description: 'Advanced coding',
        supportedMethods: ['generateContent'],
        inputTokenLimit: 2097152,
        outputTokenLimit: 65536,
        compatible: true,
        incompatibilityReason: null,
      },
      {
        id: 'models/embedding-001',
        displayName: 'Embedding 001',
        description: 'Vector embedding',
        supportedMethods: ['embedContent'],
        inputTokenLimit: 2048,
        outputTokenLimit: null,
        compatible: false,
        incompatibilityReason: 'Does not support generateContent text generation.',
      },
    ];

    assert.equal(filterCompatibleGeminiModels(models, '').length, 2);
    assert.deepEqual(
      filterCompatibleGeminiModels(models, 'flash').map((m) => m.id),
      ['models/gemini-2.5-flash'],
    );
    assert.deepEqual(
      filterCompatibleGeminiModels(models, 'coding').map((m) => m.id),
      ['models/gemini-2.5-pro'],
    );
    assert.equal(filterCompatibleGeminiModels(models, 'embedding').length, 0);
    assert.equal(
      findGeminiModelBySelection(models, 'gemini-2.5-flash')?.id,
      'models/gemini-2.5-flash',
    );
  });
});
