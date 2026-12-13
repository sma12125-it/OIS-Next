import {
  DEFAULT_LOCALE,
  OIS_LOCALE_STORAGE_KEY,
  type Locale,
  type TextDirection,
} from './types.ts';

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'fa';
}

export function getLocaleDirection(locale: Locale): TextDirection {
  return locale === 'fa' ? 'rtl' : 'ltr';
}

export function resolveInitialLocale(): Locale {
  if (typeof window === 'undefined') {
    return DEFAULT_LOCALE;
  }

  try {
    const stored = window.localStorage.getItem(OIS_LOCALE_STORAGE_KEY);
    if (isSupportedLocale(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }

  return DEFAULT_LOCALE;
}

export interface ApplyLocaleOptions {
  persist?: boolean;
}

export function applyLocaleToDocument(
  locale: Locale,
  options: ApplyLocaleOptions = {},
): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = getLocaleDirection(locale);
    root.dataset.locale = locale;
  }

  if (options.persist ?? true) {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(OIS_LOCALE_STORAGE_KEY, locale);
      }
    } catch {
      // Ignore storage access errors
    }
  }
}
