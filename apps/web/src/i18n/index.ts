export { EN_TRANSLATIONS, type TranslationDictionary, type TranslationKey } from './en.ts';
export { FA_TRANSLATIONS } from './fa.ts';
export {
  applyLocaleToDocument,
  getLocaleDirection,
  isSupportedLocale,
  resolveInitialLocale,
  type ApplyLocaleOptions,
} from './locale.ts';
export {
  formatDateTimeForLocale,
  formatNumberForLocale,
  formatShortTimeForLocale,
  formatUptimeForLocale,
  LocaleOverrideProvider,
  translate,
  translateApiErrorMessage,
  useTranslation,
  type TranslatorHook,
} from './translate.ts';
export {
  DEFAULT_LOCALE,
  OIS_LOCALE_STORAGE_KEY,
  type Locale,
  type TextDirection,
  type TranslationParams,
} from './types.ts';
