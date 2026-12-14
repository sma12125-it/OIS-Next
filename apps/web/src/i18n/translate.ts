import { createContext, createElement, useCallback, useContext, type ReactNode } from 'react';
import { useDesktopStore } from '../desktop/store.ts';
import { EN_TRANSLATIONS, type TranslationKey } from './en.ts';
import { FA_TRANSLATIONS } from './fa.ts';
import { getLocaleDirection } from './locale.ts';
import type { Locale, TextDirection, TranslationParams } from './types.ts';

const LocaleOverrideContext = createContext<Locale | null>(null);

export function LocaleOverrideProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return createElement(LocaleOverrideContext.Provider, { value: locale }, children);
}

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = {
  en: EN_TRANSLATIONS,
  fa: FA_TRANSLATIONS,
};

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const val = params[name];
    return val === undefined ? `{{${name}}}` : String(val);
  });
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dict = DICTIONARIES[locale] ?? EN_TRANSLATIONS;
  const raw = dict[key] ?? EN_TRANSLATIONS[key] ?? key;
  return interpolate(raw, params);
}

const KNOWN_ERROR_CODE_KEYS: Record<string, TranslationKey> = {
  database_unavailable: 'errors.database_unavailable',
  database_schema_missing: 'errors.database_schema_missing',
  encryption_key_missing: 'errors.encryption_key_missing',
  encryption_key_invalid: 'errors.encryption_key_invalid',
  encryption_key_mismatch: 'errors.encryption_key_mismatch',
  decryption_failed: 'errors.decryption_failed',
  configuration_error: 'errors.configuration_error',
  api_key_missing: 'errors.api_key_missing',
  authentication_error: 'errors.authentication_error',
  permission_denied: 'errors.permission_denied',
  model_not_found: 'errors.model_not_found',
  model_not_supported: 'errors.model_not_supported',
  rate_limited: 'errors.rate_limited',
  quota_exceeded: 'errors.quota_exceeded',
  timeout: 'errors.timeout',
  aborted: 'errors.aborted',
  provider_unavailable: 'errors.provider_unavailable',
  provider_disabled: 'errors.provider_disabled',
  provider_error: 'errors.provider_error',
  stream_in_progress: 'errors.stream_in_progress',
  invalid_request: 'errors.invalid_request',
  not_found: 'errors.not_found',
  invalid_state: 'errors.invalid_state',
  validation_failed: 'errors.validation_failed',
  goal_not_validated: 'errors.goal_not_validated',
};

export function translateApiErrorMessage(
  locale: Locale,
  code: string | null | undefined,
  fallbackMessage?: string | null,
): string {
  if (code) {
    const mappedKey = KNOWN_ERROR_CODE_KEYS[code];
    if (mappedKey) {
      return translate(locale, mappedKey);
    }
  }
  return fallbackMessage?.trim() || translate(locale, 'errors.provider_error');
}

export function formatNumberForLocale(locale: Locale, value: number): string {
  try {
    return value.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US');
  } catch {
    return String(value);
  }
}

export function formatShortTimeForLocale(locale: Locale, isoString: string): string {
  try {
    return new Date(isoString).toLocaleTimeString(locale === 'fa' ? 'fa-IR' : undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function formatDateTimeForLocale(locale: Locale, isoString: string): string {
  try {
    return new Date(isoString).toLocaleString(locale === 'fa' ? 'fa-IR' : undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function formatUptimeForLocale(locale: Locale, seconds: number): string {
  if (locale === 'fa') {
    if (seconds < 60) {
      return `${formatNumberForLocale(locale, seconds)} ثانیه`;
    }
    const mins = Math.floor(seconds / 60);
    const remSeconds = seconds % 60;
    if (mins < 60) {
      return `${formatNumberForLocale(locale, mins)} دقیقه و ${formatNumberForLocale(locale, remSeconds)} ثانیه`;
    }
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${formatNumberForLocale(locale, hours)} ساعت و ${formatNumberForLocale(locale, remMins)} دقیقه`;
  }

  if (seconds < 60) {
    return `${seconds}s`;
  }
  const mins = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (mins < 60) {
    return `${mins}m ${remSeconds}s`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}h ${remMins}m`;
}

export interface TranslatorHook {
  locale: Locale;
  dir: TextDirection;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  formatNumber: (value: number) => string;
  formatTime: (iso: string) => string;
  formatDateTime: (iso: string) => string;
  formatUptime: (seconds: number) => string;
  translateError: (code: string | null | undefined, fallback?: string | null) => string;
}

export function useTranslation(): TranslatorHook {
  const overrideLocale = useContext(LocaleOverrideContext);
  const storeLocale = useDesktopStore((state) => state.locale);
  const locale = overrideLocale ?? storeLocale;
  const setLocale = useDesktopStore((state) => state.setLocale);
  const dir = getLocaleDirection(locale);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
    [locale],
  );

  const formatNumber = useCallback(
    (value: number) => formatNumberForLocale(locale, value),
    [locale],
  );

  const formatTime = useCallback(
    (iso: string) => formatShortTimeForLocale(locale, iso),
    [locale],
  );

  const formatDateTime = useCallback(
    (iso: string) => formatDateTimeForLocale(locale, iso),
    [locale],
  );

  const formatUptime = useCallback(
    (seconds: number) => formatUptimeForLocale(locale, seconds),
    [locale],
  );

  const translateError = useCallback(
    (code: string | null | undefined, fallback?: string | null) =>
      translateApiErrorMessage(locale, code, fallback),
    [locale],
  );

  return {
    locale,
    dir,
    setLocale,
    t,
    formatNumber,
    formatTime,
    formatDateTime,
    formatUptime,
    translateError,
  };
}
