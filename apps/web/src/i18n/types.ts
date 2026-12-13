export type Locale = 'en' | 'fa';
export type TextDirection = 'ltr' | 'rtl';

export const OIS_LOCALE_STORAGE_KEY = 'ois-next-locale';
export const DEFAULT_LOCALE: Locale = 'en';

export type TranslationParams = Record<string, string | number>;
