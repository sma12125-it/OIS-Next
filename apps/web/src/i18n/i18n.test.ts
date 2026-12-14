import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as { React?: typeof React }).React = React;
import { DesktopDock } from '../desktop/components/DesktopDock.tsx';
import { DesktopTopBar } from '../desktop/components/DesktopTopBar.tsx';
import { DesktopShell } from '../desktop/DesktopShell.tsx';
import { createDesktopStore, useDesktopStore } from '../desktop/store.ts';
import { SystemStatusApp } from '../apps/system-status/SystemStatusApp.tsx';
import { ChiefAiApp } from '../apps/chief-ai/ChiefAiApp.tsx';
import {
  applyLocaleToDocument,
  EN_TRANSLATIONS,
  FA_TRANSLATIONS,
  formatNumberForLocale,
  formatUptimeForLocale,
  getLocaleDirection,
  LocaleOverrideProvider,
  OIS_LOCALE_STORAGE_KEY,
  resolveInitialLocale,
  translate,
  translateApiErrorMessage,
  type TranslationKey,
} from './index.ts';

function extractPlaceholders(template: string): string[] {
  return [...template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!).sort();
}

describe('Bilingual Localization (English / Persian) & RTL Support', () => {
  afterEach(() => {
    useDesktopStore.getState().setLocale('en');
  });

  it('1. maintains 100% translation key and placeholder parity between English and Persian dictionaries', () => {
    const enKeys = Object.keys(EN_TRANSLATIONS).sort() as TranslationKey[];
    const faKeys = Object.keys(FA_TRANSLATIONS).sort() as TranslationKey[];

    assert.deepEqual(faKeys, enKeys);
    assert.ok(enKeys.length >= 150);

    for (const key of enKeys) {
      assert.ok(EN_TRANSLATIONS[key].trim().length > 0, `Empty EN string for ${key}`);
      assert.ok(FA_TRANSLATIONS[key].trim().length > 0, `Empty FA string for ${key}`);
      assert.deepEqual(
        extractPlaceholders(FA_TRANSLATIONS[key]),
        extractPlaceholders(EN_TRANSLATIONS[key]),
        `Placeholder mismatch for translation key "${key}"`,
      );
    }
  });

  it('2. interpolates parameters, resolves locale directions, formats numbers/uptime, and translates API errors', () => {
    assert.equal(getLocaleDirection('en'), 'ltr');
    assert.equal(getLocaleDirection('fa'), 'rtl');

    assert.equal(
      translate('en', 'desktop.returnToApp', { app: 'Settings' }),
      'Return to Settings',
    );
    assert.equal(
      translate('fa', 'desktop.returnToApp', { app: 'تنظیمات' }),
      'بازگشت به تنظیمات',
    );

    assert.equal(formatUptimeForLocale('en', 125), '2m 5s');
    assert.ok(formatUptimeForLocale('fa', 125).includes('دقیقه'));
    assert.notEqual(formatNumberForLocale('fa', 42), '');

    assert.equal(
      translateApiErrorMessage('fa', 'encryption_key_missing', 'Fallback'),
      FA_TRANSLATIONS['errors.encryption_key_missing'],
    );
    for (const code of [
      'api_key_missing',
      'permission_denied',
      'model_not_found',
      'model_not_supported',
      'quota_exceeded',
    ] as const) {
      assert.equal(
        translateApiErrorMessage('en', code, 'Fallback'),
        EN_TRANSLATIONS[`errors.${code}`],
      );
      assert.equal(
        translateApiErrorMessage('fa', code, 'Fallback'),
        FA_TRANSLATIONS[`errors.${code}`],
      );
    }
    assert.equal(
      translateApiErrorMessage('fa', 'unknown_code', 'Custom fallback'),
      'Custom fallback',
    );
  });

  it('3. persists and restores selected locale using localStorage and updates document lang/dir', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const originalDocument = (globalThis as { document?: unknown }).document;

    const storage = new Map<string, string>();
    const rootEl = {
      lang: 'en',
      dir: 'ltr',
      dataset: {} as Record<string, string>,
    };

    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        },
      },
    };
    (globalThis as { document?: unknown }).document = {
      documentElement: rootEl,
    };

    try {
      // Defaults to English when nothing stored
      assert.equal(resolveInitialLocale(), 'en');

      applyLocaleToDocument('fa');
      assert.equal(storage.get(OIS_LOCALE_STORAGE_KEY), 'fa');
      assert.equal(rootEl.lang, 'fa');
      assert.equal(rootEl.dir, 'rtl');
      assert.equal(rootEl.dataset.locale, 'fa');
      assert.equal(resolveInitialLocale(), 'fa');

      applyLocaleToDocument('en');
      assert.equal(storage.get(OIS_LOCALE_STORAGE_KEY), 'en');
      assert.equal(rootEl.lang, 'en');
      assert.equal(rootEl.dir, 'ltr');
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
      if (originalDocument === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = originalDocument;
      }
    }
  });

  it('4. switches DesktopShell, TopBar, Dock, SystemStatus, and ChiefAI UI cleanly to Persian RTL', () => {
    const store = createDesktopStore('light');
    store.getState().setLocale('fa');
    assert.equal(store.getState().locale, 'fa');
    const state = store.getState();

    const shellHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, { locale: 'fa', children: createElement(DesktopShell) }),
    );
    assert.ok(shellHtml.includes('dir="rtl"'));
    assert.ok(shellHtml.includes('lang="fa"'));
    assert.ok(shellHtml.includes(FA_TRANSLATIONS['apps.systemStatus.title']));
    assert.ok(shellHtml.includes(FA_TRANSLATIONS['apps.chiefAi.title']));
    assert.ok(shellHtml.includes(FA_TRANSLATIONS['apps.settings.title']));

    const topBarHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(DesktopTopBar, {
          activeWindowId: state.activeWindowId,
          windowOrder: state.windowOrder,
          windows: state.windows,
          theme: state.theme,
          onChangeTheme: () => {},
          onShowDesktop: () => {},
          onSelectApp: () => {},
        }),
      }),
    );
    assert.ok(topBarHtml.includes(FA_TRANSLATIONS['common.desktop']));
    assert.ok(topBarHtml.includes(FA_TRANSLATIONS['common.english']));

    const dockHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(DesktopDock, {
          windows: state.windows,
          activeWindowId: state.activeWindowId,
          onSelectApp: () => {},
        }),
      }),
    );
    assert.ok(dockHtml.includes(`aria-label="${FA_TRANSLATIONS['desktop.dockAriaLabel']}"`));

    const sysHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, { locale: 'fa', children: createElement(SystemStatusApp) }),
    );
    assert.ok(sysHtml.includes(FA_TRANSLATIONS['systemStatus.heading']));
    assert.ok(sysHtml.includes('dir="ltr"'));

    const chiefHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(ChiefAiApp, {
          initialStatus: {
            ai: {
              mode: 'mock',
              provider: 'mock',
              model: 'mock-ois-v1',
              streaming: true,
              configured: true,
              message: 'Mock active',
            },
            persistence: {
              status: 'connected',
              persistent: true,
              provider: 'postgresql',
              message: 'Connected',
            },
          },
          initialConversations: [],
          initialConversation: null,
          skipInitialFetch: true,
        }),
      }),
    );
    assert.ok(chiefHtml.includes(FA_TRANSLATIONS['chiefAi.newSession']));
    assert.ok(chiefHtml.includes(FA_TRANSLATIONS['chiefAi.emptyHeading']));
    assert.ok(chiefHtml.includes('rtl:-scale-x-100'));
  });
});
