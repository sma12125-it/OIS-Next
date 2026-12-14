import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AiProviderConfigSummary,
  AiProviderId,
  AiProviderModelInfo,
  AiProvidersSettingsResponse,
  ConfigurableAiProviderId,
  DiscoverAiProviderModelsResponse,
} from '@ois/contracts';
import {
  KeyValueRow,
  OIS_THEME_STORAGE_KEY,
  StatusIndicator,
  Surface,
  ThemeSwitch,
} from '@ois/ui';
import { useDesktopStore } from '../../desktop/store.ts';
import { useTranslation, type TranslationKey } from '../../i18n/index.ts';
import {
  AiSettingsClientError,
  defaultAiSettingsClient,
  type AiSettingsClient,
} from '../../lib/aiSettingsClient.ts';

export interface SettingsAppProps {
  aiSettingsClient?: AiSettingsClient;
  initialAiSettings?: AiProvidersSettingsResponse | null;
  skipAiSettingsFetch?: boolean;
  initialGeminiModels?: DiscoverAiProviderModelsResponse | null;
  initialGeminiDiscoveryError?: string | null;
  defaultGeminiPickerOpen?: boolean;
}

interface ProviderFormState {
  enabled: boolean;
  apiKey: string;
  showApiKey: boolean;
  clearApiKey: boolean;
  model: string;
  baseUrl: string;
  showAdvanced: boolean;
  confirmClear: boolean;
  isSaving: boolean;
  isTesting: boolean;
  isClearing: boolean;
  feedback: { tone: 'nominal' | 'critical'; message: string } | null;
}

interface GeminiDiscoveryState {
  status: 'idle' | 'loading' | 'loaded' | 'error';
  data: DiscoverAiProviderModelsResponse | null;
  error: string | null;
}

const NON_GEMINI_MODEL_SUGGESTIONS: Record<'openai' | 'ollama', readonly string[]> = {
  openai: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o'],
  ollama: ['llama3.1', 'qwen2.5:14b', 'mistral'],
};

const PROVIDER_TITLE_KEYS: Record<ConfigurableAiProviderId, TranslationKey> = {
  gemini: 'settings.provider.gemini.name',
  openai: 'settings.provider.openai.name',
  ollama: 'settings.provider.ollama.name',
};

const PROVIDER_DESC_KEYS: Record<ConfigurableAiProviderId, TranslationKey> = {
  gemini: 'settings.provider.gemini.desc',
  openai: 'settings.provider.openai.desc',
  ollama: 'settings.provider.ollama.desc',
};

export function findGeminiModelBySelection(
  models: readonly AiProviderModelInfo[],
  selectedModel: string,
): AiProviderModelInfo | undefined {
  const trimmed = selectedModel.trim();
  if (!trimmed) {
    return undefined;
  }
  const exact = models.find((m) => m.id === trimmed);
  if (exact) {
    return exact;
  }
  if (!trimmed.startsWith('models/')) {
    return models.find((m) => m.id === `models/${trimmed}`);
  }
  return undefined;
}

export function filterCompatibleGeminiModels(
  models: readonly AiProviderModelInfo[],
  query: string,
): AiProviderModelInfo[] {
  const normalized = query.trim().toLowerCase();
  const compatible = models.filter((m) => m.compatible);
  if (!normalized) {
    return compatible;
  }
  return compatible.filter(
    (m) =>
      m.id.toLowerCase().includes(normalized) ||
      m.displayName.toLowerCase().includes(normalized) ||
      (m.description?.toLowerCase().includes(normalized) ?? false),
  );
}

function buildInitialFormState(summary: AiProviderConfigSummary): ProviderFormState {
  return {
    enabled: summary.enabled,
    apiKey: '',
    showApiKey: false,
    clearApiKey: false,
    model:
      summary.provider === 'gemini'
        ? (summary.model ?? '')
        : (summary.model ?? summary.effectiveModel),
    baseUrl:
      summary.baseUrl ??
      (summary.provider === 'ollama' ? summary.effectiveBaseUrl : ''),
    showAdvanced: summary.provider === 'ollama' || Boolean(summary.baseUrl),
    confirmClear: false,
    isSaving: false,
    isTesting: false,
    isClearing: false,
    feedback: null,
  };
}

export function SettingsApp({
  aiSettingsClient = defaultAiSettingsClient,
  initialAiSettings = null,
  skipAiSettingsFetch = false,
  initialGeminiModels = null,
  initialGeminiDiscoveryError = null,
  defaultGeminiPickerOpen = false,
}: SettingsAppProps) {
  const { locale, dir, setLocale, t, formatNumber, formatDateTime, translateError } =
    useTranslation();

  const theme = useDesktopStore((state) => state.theme);
  const setTheme = useDesktopStore((state) => state.setTheme);
  const resetThemeToSystem = useDesktopStore((state) => state.resetThemeToSystem);
  const openAppCount = useDesktopStore((state) => state.windowOrder.length);

  const [aiSettings, setAiSettings] = useState<AiProvidersSettingsResponse | null>(
    initialAiSettings,
  );
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(!skipAiSettingsFetch);
  const [aiLoadError, setAiLoadError] = useState<string | null>(null);
  const [isSelectingActive, setIsSelectingActive] = useState<boolean>(false);
  const [isRotatingKeys, setIsRotatingKeys] = useState<boolean>(false);
  const [globalAiFeedback, setGlobalAiFeedback] = useState<{
    tone: 'nominal' | 'critical';
    message: string;
  } | null>(null);

  const [geminiDiscovery, setGeminiDiscovery] = useState<GeminiDiscoveryState>(() => ({
    status: initialGeminiDiscoveryError
      ? 'error'
      : initialGeminiModels
        ? 'loaded'
        : 'idle',
    data: initialGeminiModels,
    error: initialGeminiDiscoveryError,
  }));
  const [geminiSearch, setGeminiSearch] = useState<string>('');
  const [isGeminiPickerOpen, setIsGeminiPickerOpen] = useState<boolean>(defaultGeminiPickerOpen);
  const [showIncompatibleGemini, setShowIncompatibleGemini] = useState<boolean>(false);

  const [forms, setForms] = useState<Record<ConfigurableAiProviderId, ProviderFormState>>(() => {
    const map = {} as Record<ConfigurableAiProviderId, ProviderFormState>;
    for (const p of initialAiSettings?.providers ?? []) {
      map[p.provider] = buildInitialFormState(p);
    }
    return map;
  });

  const syncFormsFromResponse = useCallback(
    (
      res: AiProvidersSettingsResponse,
      providersToSync: readonly ConfigurableAiProviderId[] | 'all' = 'all',
    ) => {
      if (providersToSync !== 'all' && providersToSync.length === 0) {
        return;
      }
      const syncSet = providersToSync === 'all' ? null : new Set(providersToSync);
      setForms((prev) => {
        const next = { ...prev };
        for (const summary of res.providers) {
          if (syncSet && !syncSet.has(summary.provider)) {
            continue;
          }
          const existingFeedback = prev[summary.provider]?.feedback ?? null;
          next[summary.provider] = {
            ...buildInitialFormState(summary),
            feedback: existingFeedback,
          };
        }
        return next;
      });
    },
    [],
  );

  const loadGeminiModels = useCallback(
    async (options?: { hasKeyOverride?: boolean; currentModelOverride?: string }) => {
      const geminiSummary = aiSettings?.providers.find((p) => p.provider === 'gemini');
      const hasKey =
        options?.hasKeyOverride ??
        Boolean(geminiSummary?.hasStoredApiKey || geminiSummary?.hasEnvApiKey);

      if (!hasKey) {
        setGeminiDiscovery((prev) => ({
          status: 'error',
          data: prev.data,
          error: t('settings.provider.geminiKeyRequiredHint'),
        }));
        return;
      }

      setGeminiDiscovery((prev) => ({
        status: 'loading',
        data: prev.data,
        error: null,
      }));

      try {
        const result = await aiSettingsClient.discoverProviderModels('gemini');
        setGeminiDiscovery({
          status: 'loaded',
          data: result,
          error: null,
        });
        const currentModel = options?.currentModelOverride ?? forms.gemini?.model ?? '';
        if (!currentModel.trim()) {
          setIsGeminiPickerOpen(true);
        }
      } catch (error) {
        const message =
          error instanceof AiSettingsClientError
            ? translateError(error.code, error.message)
            : t('errors.provider_unavailable');
        setGeminiDiscovery((prev) => ({
          status: 'error',
          data: prev.data,
          error: message,
        }));
      }
    },
    [aiSettings, aiSettingsClient, forms.gemini?.model, t, translateError],
  );

  const loadAiSettings = useCallback(
    async (syncFormProviders: readonly ConfigurableAiProviderId[] | 'all' = 'all') => {
      setIsLoadingAi(true);
      setAiLoadError(null);
      try {
        const next = await aiSettingsClient.fetchSettings();
        setAiSettings(next);
        syncFormsFromResponse(next, syncFormProviders);
        return next;
      } catch (error) {
        if (error instanceof AiSettingsClientError) {
          setAiLoadError(translateError(error.code, error.message));
        } else {
          setAiLoadError(t('errors.provider_unavailable'));
        }
        return null;
      } finally {
        setIsLoadingAi(false);
      }
    },
    [aiSettingsClient, syncFormsFromResponse, t, translateError],
  );

  useEffect(() => {
    if (skipAiSettingsFetch) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const next = await loadAiSettings();
      if (cancelled || !next) {
        return;
      }
      const geminiSummary = next.providers.find((p) => p.provider === 'gemini');
      if (geminiSummary && (geminiSummary.hasStoredApiKey || geminiSummary.hasEnvApiKey)) {
        await loadGeminiModels({
          hasKeyOverride: true,
          currentModelOverride: geminiSummary.model ?? '',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run initial fetch once on mount when skipAiSettingsFetch is false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipAiSettingsFetch]);

  const updateForm = (
    provider: ConfigurableAiProviderId,
    patch: Partial<ProviderFormState>,
  ) => {
    setForms((prev) => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        ...patch,
      },
    }));
  };

  const getProviderLabel = (provider: AiProviderId): string => {
    if (provider === 'mock') {
      return t('settings.mockProviderTitle');
    }
    return t(PROVIDER_TITLE_KEYS[provider]);
  };

  const validateForm = (
    provider: ConfigurableAiProviderId,
    form: ProviderFormState,
  ): string | null => {
    const trimmedUrl = form.baseUrl.trim();
    if (trimmedUrl.length > 0) {
      if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
        return t('settings.provider.validationUrl');
      }
      try {
        new URL(trimmedUrl);
      } catch {
        return t('settings.provider.validationUrl');
      }
    }
    if (form.model.trim().length > 200) {
      return t('settings.provider.validationModel');
    }
    if (provider === 'ollama' && !trimmedUrl) {
      return t('settings.provider.validationUrl');
    }
    return null;
  };

  const handleSelectActiveProvider = async (provider: AiProviderId) => {
    setIsSelectingActive(true);
    setGlobalAiFeedback(null);
    try {
      await aiSettingsClient.selectActiveProvider(provider);
      await loadAiSettings([]);
      setGlobalAiFeedback({
        tone: 'nominal',
        message: t('settings.provider.activatedMsg', {
          provider: getProviderLabel(provider),
        }),
      });
    } catch (error) {
      setGlobalAiFeedback({
        tone: 'critical',
        message:
          error instanceof AiSettingsClientError
            ? translateError(error.code, error.message)
            : t('errors.provider_error'),
      });
    } finally {
      setIsSelectingActive(false);
    }
  };

  const handleSaveProvider = async (provider: ConfigurableAiProviderId) => {
    const form = forms[provider];
    if (!form) {
      return;
    }

    const validationError = validateForm(provider, form);
    if (validationError) {
      updateForm(provider, {
        feedback: { tone: 'critical', message: validationError },
      });
      return;
    }

    const currentSummary = aiSettings?.providers.find((p) => p.provider === provider);
    const hasPendingCredentialOrUrlChange =
      form.apiKey.trim().length > 0 ||
      form.baseUrl.trim() !== (currentSummary?.baseUrl ?? '');

    if (
      provider === 'gemini' &&
      !form.clearApiKey &&
      !hasPendingCredentialOrUrlChange &&
      form.model.trim().length > 0 &&
      geminiDiscovery.status === 'loaded' &&
      geminiDiscovery.data
    ) {
      const matched = findGeminiModelBySelection(geminiDiscovery.data.models, form.model);
      if (!matched || !matched.compatible) {
        updateForm(provider, {
          feedback: {
            tone: 'critical',
            message: t('settings.provider.geminiSelectedValidationRequired'),
          },
        });
        return;
      }
    }

    updateForm(provider, { isSaving: true, feedback: null, confirmClear: false });

    try {
      const saved = await aiSettingsClient.saveProviderConfig(provider, {
        enabled: form.enabled,
        model: form.model.trim() || null,
        baseUrl: form.baseUrl.trim() || null,
        ...(form.clearApiKey
          ? { clearApiKey: true }
          : form.apiKey.trim()
            ? { apiKey: form.apiKey.trim() }
            : {}),
      });
      await loadAiSettings([provider]);
      updateForm(provider, {
        isSaving: false,
        apiKey: '',
        showApiKey: false,
        clearApiKey: false,
        feedback: {
          tone: 'nominal',
          message: t('settings.provider.savedMsg', {
            provider: getProviderLabel(provider),
          }),
        },
      });

      if (provider === 'gemini') {
        if (form.clearApiKey && !saved.provider.hasEnvApiKey) {
          setGeminiDiscovery({ status: 'idle', data: null, error: null });
          setIsGeminiPickerOpen(false);
        } else if (saved.provider.hasStoredApiKey || saved.provider.hasEnvApiKey) {
          await loadGeminiModels({
            hasKeyOverride: true,
            currentModelOverride: saved.provider.model ?? '',
          });
        }
      }
    } catch (error) {
      updateForm(provider, {
        isSaving: false,
        feedback: {
          tone: 'critical',
          message:
            error instanceof AiSettingsClientError
              ? translateError(error.code, error.message)
              : t('errors.provider_error'),
        },
      });
    }
  };

  const handleTestProvider = async (provider: ConfigurableAiProviderId) => {
    const form = forms[provider];
    if (!form) {
      return;
    }

    const validationError = validateForm(provider, form);
    if (validationError) {
      updateForm(provider, {
        feedback: { tone: 'critical', message: validationError },
      });
      return;
    }

    const currentSummary = aiSettings?.providers.find((p) => p.provider === provider);
    const hasPendingCredentialOrUrlChange =
      form.apiKey.trim().length > 0 ||
      form.baseUrl.trim() !== (currentSummary?.baseUrl ?? '');

    if (provider === 'gemini') {
      if (!form.model.trim()) {
        updateForm(provider, {
          feedback: {
            tone: 'critical',
            message: t('settings.provider.geminiSelectedValidationRequired'),
          },
        });
        return;
      }
      if (
        !hasPendingCredentialOrUrlChange &&
        geminiDiscovery.status === 'loaded' &&
        geminiDiscovery.data
      ) {
        const matched = findGeminiModelBySelection(geminiDiscovery.data.models, form.model);
        if (!matched || !matched.compatible) {
          updateForm(provider, {
            feedback: {
              tone: 'critical',
              message: t('settings.provider.geminiSelectedValidationRequired'),
            },
          });
          return;
        }
      }
    }

    updateForm(provider, { isTesting: true, feedback: null });

    try {
      const result = await aiSettingsClient.testProviderConnection(provider, {
        ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
        model: form.model.trim() || null,
        baseUrl: form.baseUrl.trim() || null,
      });

      await loadAiSettings([]);
      if (result.success) {
        updateForm(provider, {
          isTesting: false,
          feedback: {
            tone: 'nominal',
            message: t('settings.provider.testSuccessMsg', {
              latencyMs: formatNumber(result.latencyMs),
              model: result.model,
            }),
          },
        });
      } else {
        updateForm(provider, {
          isTesting: false,
          feedback: {
            tone: 'critical',
            message: `${t('settings.provider.testFailPrefix')}: ${translateError(
              result.errorCode,
              result.message,
            )}`,
          },
        });
      }
    } catch (error) {
      updateForm(provider, {
        isTesting: false,
        feedback: {
          tone: 'critical',
          message:
            error instanceof AiSettingsClientError
              ? translateError(error.code, error.message)
              : t('errors.provider_unavailable'),
        },
      });
    }
  };

  const handleClearProvider = async (provider: ConfigurableAiProviderId) => {
    updateForm(provider, { isClearing: true, feedback: null, confirmClear: false });

    try {
      const cleared = await aiSettingsClient.deleteProviderConfig(provider);
      await loadAiSettings([provider]);
      if (provider === 'gemini' && !cleared.summary.hasEnvApiKey) {
        setGeminiDiscovery({ status: 'idle', data: null, error: null });
        setIsGeminiPickerOpen(false);
      }
      updateForm(provider, {
        isClearing: false,
        feedback: {
          tone: 'nominal',
          message: t('settings.provider.clearedMsg', {
            provider: getProviderLabel(provider),
          }),
        },
      });
    } catch (error) {
      updateForm(provider, {
        isClearing: false,
        feedback: {
          tone: 'critical',
          message:
            error instanceof AiSettingsClientError
              ? translateError(error.code, error.message)
              : t('errors.provider_error'),
        },
      });
    }
  };

  const handleRotateKeys = async () => {
    setIsRotatingKeys(true);
    setGlobalAiFeedback(null);
    try {
      const res = await aiSettingsClient.rotateEncryptionKeys();
      await loadAiSettings([]);
      setGlobalAiFeedback({
        tone: 'nominal',
        message: t('settings.rotateKeysDone', {
          count: formatNumber(res.rotatedCount),
          keyId: res.activeKeyId,
        }),
      });
    } catch (error) {
      setGlobalAiFeedback({
        tone: 'critical',
        message:
          error instanceof AiSettingsClientError
            ? translateError(error.code, error.message)
            : t('errors.provider_error'),
      });
    } finally {
      setIsRotatingKeys(false);
    }
  };

  const compatibleGeminiModels = useMemo(
    () =>
      geminiDiscovery.data
        ? filterCompatibleGeminiModels(geminiDiscovery.data.models, geminiSearch)
        : [],
    [geminiDiscovery.data, geminiSearch],
  );

  const allCompatibleGeminiCount = useMemo(
    () => geminiDiscovery.data?.models.filter((m) => m.compatible).length ?? 0,
    [geminiDiscovery.data],
  );

  const incompatibleGeminiModels = useMemo(
    () => geminiDiscovery.data?.models.filter((m) => !m.compatible) ?? [],
    [geminiDiscovery.data],
  );

  const isPersistenceConnected = aiSettings?.persistence.status === 'connected';
  const encryption = aiSettings?.encryption;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-ois-text text-balance">
          {t('settings.heading')}
        </h2>
        <p className="text-sm text-ois-text-muted">{t('settings.subheading')}</p>
      </div>

      {/* General, Language, and Appearance Sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-stretch">
        {/* Language & Direction */}
        <Surface
          as="section"
          aria-label={t('settings.languageTitle')}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="space-y-1 pb-4 border-b border-ois-border-subtle">
              <h3 className="text-base font-semibold text-ois-text">
                {t('settings.languageTitle')}
              </h3>
              <p className="text-sm text-ois-text-muted">{t('settings.languageSubtitle')}</p>
            </div>

            <div className="mt-4">
              <div
                role="radiogroup"
                aria-label={t('settings.languageLabel')}
                className="grid grid-cols-2 gap-2 rounded-lg border border-ois-border bg-ois-surface-subtle p-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={locale === 'en'}
                  onClick={() => setLocale('en')}
                  className={`min-h-[38px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ois-focus-ring ${
                    locale === 'en'
                      ? 'bg-ois-surface text-ois-text shadow-xs'
                      : 'text-ois-text-muted hover:text-ois-text'
                  }`}
                >
                  {t('common.english')}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={locale === 'fa'}
                  onClick={() => setLocale('fa')}
                  className={`min-h-[38px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ois-focus-ring ${
                    locale === 'fa'
                      ? 'bg-ois-surface text-ois-text shadow-xs'
                      : 'text-ois-text-muted hover:text-ois-text'
                  }`}
                >
                  {t('common.persian')}
                </button>
              </div>
            </div>

            <dl className="mt-3">
              <KeyValueRow
                label={t('settings.activeLanguage')}
                value={locale === 'fa' ? t('common.persian') : t('common.english')}
              />
              <KeyValueRow
                label={t('settings.documentDirection')}
                value={dir === 'rtl' ? t('settings.directionRtl') : t('settings.directionLtr')}
              />
            </dl>
          </div>

          <div className="mt-4 pt-4 border-t border-ois-border-subtle">
            <p className="text-xs text-ois-text-muted">{t('settings.languagePersistenceNote')}</p>
          </div>
        </Surface>

        {/* Color Theme / Appearance */}
        <Surface
          as="section"
          aria-label={t('settings.appearanceTitle')}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-col gap-3 pb-4 border-b border-ois-border-subtle sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-ois-text">
                  {t('settings.appearanceTitle')}
                </h3>
                <p className="text-sm text-ois-text-muted">{t('settings.appearanceSubtitle')}</p>
              </div>
              <div className="shrink-0">
                <ThemeSwitch
                  theme={theme}
                  onChange={setTheme}
                  labels={{
                    groupLabel: t('common.colorTheme'),
                    light: t('common.light'),
                    lightAria: t('common.lightTheme'),
                    dark: t('common.dark'),
                    darkAria: t('common.darkTheme'),
                  }}
                />
              </div>
            </div>

            <dl className="mt-2">
              <KeyValueRow
                label={t('settings.activeTheme')}
                value={theme === 'dark' ? t('common.dark') : t('common.light')}
              />
              <KeyValueRow
                label={t('settings.storageKey')}
                value={
                  <span dir="ltr" className="inline-block">
                    {OIS_THEME_STORAGE_KEY}
                  </span>
                }
                mono
              />
              <KeyValueRow
                label={t('settings.contrastStandard')}
                value={t('settings.contrastStandardValue')}
              />
            </dl>
          </div>

          <div className="mt-4 pt-4 border-t border-ois-border-subtle flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ois-text-muted">{t('settings.themeResetNote')}</p>
            <button
              type="button"
              onClick={resetThemeToSystem}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
              <span>{t('settings.useSystemTheme')}</span>
            </button>
          </div>
        </Surface>

        {/* General & Environment */}
        <Surface
          as="section"
          aria-label={t('settings.generalTitle')}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">
                  {t('settings.generalTitle')}
                </h3>
                <p className="text-sm text-ois-text-muted">{t('settings.generalSubtitle')}</p>
              </div>
              <StatusIndicator tone="info" label={t('settings.baselineBadge')} />
            </div>

            <dl className="mt-2">
              <KeyValueRow
                label={t('settings.shellMode')}
                value={t('settings.shellModeValue')}
              />
              <KeyValueRow
                label={t('settings.openApps')}
                value={formatNumber(openAppCount)}
                mono
              />
              <KeyValueRow
                label={t('settings.themePersistence')}
                value={t('settings.browserLocalStorage')}
              />
              <KeyValueRow
                label={t('settings.directionSupport')}
                value={t('settings.directionSupportValue')}
              />
            </dl>
          </div>
        </Surface>
      </div>

      {/* AI Providers Section */}
      <Surface as="section" aria-label={t('settings.aiTitle')} className="p-5 sm:p-6 space-y-6">
        <div className="flex flex-col gap-3 pb-4 border-b border-ois-border-subtle sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-ois-text">{t('settings.aiTitle')}</h3>
            <p className="text-sm text-ois-text-muted">{t('settings.aiSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAiSettings()}
            disabled={isLoadingAi}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${isLoadingAi ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{t('settings.aiRefresh')}</span>
          </button>
        </div>

        {aiLoadError && (
          <div className="rounded-lg border border-ois-status-critical-border bg-ois-surface-subtle p-4">
            <StatusIndicator tone="critical" label={aiLoadError} />
          </div>
        )}

        {isLoadingAi && !aiSettings ? (
          <p className="text-sm text-ois-text-muted">{t('settings.aiLoading')}</p>
        ) : aiSettings ? (
          <div className="space-y-6">
            {/* Persistence and Encryption Readiness */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {!isPersistenceConnected ? (
                <div className="rounded-lg border border-ois-border bg-ois-surface-subtle p-4 space-y-1.5">
                  <StatusIndicator
                    tone="attention"
                    label={t('settings.persistenceWarningTitle')}
                  />
                  <p className="text-xs leading-relaxed text-ois-text-secondary">
                    {t('settings.persistenceWarningBody')}
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-ois-border bg-ois-surface-subtle p-4 space-y-1.5">
                  <StatusIndicator tone="nominal" label={t('common.connected')} />
                  <p className="text-xs text-ois-text-secondary">
                    {t('systemStatus.dbMessageConnected')}
                  </p>
                </div>
              )}

              <div className="rounded-lg border border-ois-border bg-ois-surface-subtle p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ois-text">
                    <ShieldCheck className="h-4 w-4 text-ois-accent shrink-0" aria-hidden="true" />
                    <span>{t('settings.encryptionStatusTitle')}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ois-text-secondary">
                    {encryption?.configured && encryption.valid && encryption.keyId
                      ? t('settings.encryptionActive', { keyId: encryption.keyId })
                      : encryption?.configured
                        ? t('settings.encryptionInvalid')
                        : t('settings.encryptionMissing')}
                  </p>
                </div>

                {encryption?.configured && encryption.valid && isPersistenceConnected && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleRotateKeys()}
                      disabled={isRotatingKeys}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface px-3 py-1 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isRotatingKeys
                          ? t('settings.rotatingKeys')
                          : t('settings.rotateKeys')}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {globalAiFeedback && (
              <div
                className={`rounded-lg border p-3.5 ${
                  globalAiFeedback.tone === 'critical'
                    ? 'border-ois-status-critical-border bg-ois-surface-subtle'
                    : 'border-ois-border bg-ois-surface-subtle'
                }`}
              >
                <StatusIndicator tone={globalAiFeedback.tone} label={globalAiFeedback.message} />
              </div>
            )}

            {/* Active Provider Selector */}
            <div className="rounded-lg border border-ois-border bg-ois-surface-subtle p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-ois-text">
                    {t('settings.activeProviderTitle')}
                  </h4>
                  <p className="text-xs text-ois-text-muted">
                    {t('settings.activeProviderSubtitle')}
                  </p>
                </div>
                <span className="text-xs text-ois-text-secondary">
                  {aiSettings.activeProviderSource === 'database'
                    ? t('settings.activeProviderSourceDb')
                    : aiSettings.activeProviderSource === 'environment'
                      ? t('settings.activeProviderSourceEnv')
                      : t('settings.activeProviderSourceDefault')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {(['mock', 'gemini', 'ollama', 'openai'] as const).map((providerId) => {
                  const isActive = aiSettings.activeProvider === providerId;
                  const summary = aiSettings.providers.find((p) => p.provider === providerId);
                  const statusTone =
                    providerId === 'mock'
                      ? 'info'
                      : summary?.configured
                        ? 'nominal'
                        : 'attention';
                  const statusText =
                    providerId === 'mock'
                      ? t('chiefAi.providerMockTag')
                      : summary && !summary.enabled
                        ? t('common.disabled')
                        : summary?.configured
                          ? t('common.configured')
                          : t('common.notConfigured');

                  return (
                    <button
                      key={providerId}
                      type="button"
                      disabled={!isPersistenceConnected || isSelectingActive}
                      onClick={() => void handleSelectActiveProvider(providerId)}
                      aria-pressed={isActive}
                      className={`flex flex-col items-start justify-between gap-2 rounded-lg border p-3 text-start transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-ois-focus-ring ${
                        isActive
                          ? 'border-ois-accent bg-ois-surface ring-1 ring-ois-accent/30'
                          : 'border-ois-border bg-ois-surface hover:bg-ois-surface-hover'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ois-text">
                          {getProviderLabel(providerId)}
                        </span>
                        {isActive && (
                          <Check className="h-3.5 w-3.5 text-ois-accent shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <StatusIndicator tone={statusTone} label={statusText} />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-ois-text-muted">{t('settings.mockProviderDesc')}</p>
            </div>

            {/* Individual Provider Panels: Gemini, Ollama, ChatGPT / OpenAI */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 items-stretch">
              {aiSettings.providers.map((summary) => {
                const provider = summary.provider;
                const form = forms[provider] ?? buildInitialFormState(summary);
                const isOllama = provider === 'ollama';
                const isGemini = provider === 'gemini';
                const hasGeminiSavedOrEnvKey =
                  summary.hasStoredApiKey || summary.hasEnvApiKey;

                const matchedGeminiModel =
                  isGemini && geminiDiscovery.data
                    ? findGeminiModelBySelection(geminiDiscovery.data.models, form.model)
                    : undefined;

                const isSavedGeminiModelUnavailable =
                  isGemini &&
                  geminiDiscovery.status === 'loaded' &&
                  form.model.trim().length > 0 &&
                  (!matchedGeminiModel || !matchedGeminiModel.compatible);

                const credentialSourceText =
                  summary.credentialSource === 'stored'
                    ? t('settings.provider.sourceStored')
                    : summary.credentialSource === 'environment'
                      ? t('settings.provider.sourceEnv')
                      : t('settings.provider.sourceNone');

                return (
                  <div
                    key={provider}
                    className={`flex flex-col justify-between rounded-lg border p-4 sm:p-5 bg-ois-surface ${
                      summary.isActive ? 'border-ois-accent' : 'border-ois-border'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-ois-border-subtle">
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-ois-text">
                            {t(PROVIDER_TITLE_KEYS[provider])}
                          </h4>
                          <p className="text-xs text-ois-text-muted">
                            {t(PROVIDER_DESC_KEYS[provider])}
                          </p>
                        </div>
                        <StatusIndicator
                          tone={
                            !summary.enabled
                              ? 'neutral'
                              : summary.configured
                                ? 'nominal'
                                : 'attention'
                          }
                          label={
                            summary.isActive
                              ? t('settings.activeBadge')
                              : !summary.enabled
                                ? t('common.disabled')
                                : summary.configured
                                  ? t('common.configured')
                                  : t('common.notConfigured')
                          }
                        />
                      </div>

                      {isOllama && (
                        <p className="rounded-md border border-ois-border bg-ois-surface-subtle p-3 text-xs leading-relaxed text-ois-text-secondary">
                          {t('settings.provider.ollamaNetworkNote')}
                        </p>
                      )}

                      <label className="flex items-center gap-2 text-xs font-medium text-ois-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.enabled}
                          onChange={(e) =>
                            updateForm(provider, { enabled: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-ois-border accent-ois-accent"
                        />
                        <span>{t('settings.provider.enabledLabel')}</span>
                      </label>

                      {/* API Key input (optional for Ollama, primary for Gemini/OpenAI) */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`ai-key-${provider}`}
                          className="block text-xs font-medium text-ois-text"
                        >
                          {isOllama
                            ? t('settings.provider.apiKeyOptionalLabel')
                            : t('settings.provider.apiKeyLabel')}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id={`ai-key-${provider}`}
                            type={form.showApiKey ? 'text' : 'password'}
                            dir="ltr"
                            autoComplete="off"
                            spellCheck={false}
                            value={form.apiKey}
                            onChange={(e) =>
                              updateForm(provider, {
                                apiKey: e.target.value,
                                clearApiKey: false,
                              })
                            }
                            placeholder={
                              summary.hasStoredApiKey
                                ? t('settings.provider.apiKeyStoredPlaceholder')
                                : t('settings.provider.apiKeyPlaceholder')
                            }
                            className="min-w-0 flex-1 rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-mono text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateForm(provider, { showApiKey: !form.showApiKey })
                            }
                            aria-label={
                              form.showApiKey
                                ? t('settings.provider.hideKey')
                                : t('settings.provider.showKey')
                            }
                            title={
                              form.showApiKey
                                ? t('settings.provider.hideKey')
                                : t('settings.provider.showKey')
                            }
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ois-border bg-ois-surface-subtle text-ois-text-secondary hover:bg-ois-surface-hover hover:text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          >
                            {form.showApiKey ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {summary.hasStoredApiKey && (
                          <label className="flex items-center gap-2 pt-1 text-[11px] text-ois-text-muted cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.clearApiKey}
                              onChange={(e) =>
                                updateForm(provider, {
                                  clearApiKey: e.target.checked,
                                  ...(e.target.checked ? { apiKey: '' } : {}),
                                })
                              }
                              className="h-3.5 w-3.5 rounded border-ois-border accent-ois-accent"
                            />
                            <span>{t('settings.provider.clearStoredKey')}</span>
                          </label>
                        )}
                      </div>

                      {/* Model Selection: Live Discovery Dropdown for Gemini; Text Input for OpenAI/Ollama */}
                      {isGemini ? (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="block text-xs font-medium text-ois-text">
                              {t('settings.provider.modelLabel')}
                            </span>
                            <button
                              type="button"
                              disabled={
                                !hasGeminiSavedOrEnvKey ||
                                geminiDiscovery.status === 'loading'
                              }
                              onClick={() => void loadGeminiModels()}
                              className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ois-text transition-colors hover:bg-ois-surface-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                            >
                              <RefreshCw
                                className={`h-3 w-3 shrink-0 ${
                                  geminiDiscovery.status === 'loading'
                                    ? 'motion-safe:animate-spin'
                                    : ''
                                }`}
                                aria-hidden="true"
                              />
                              <span>
                                {geminiDiscovery.status === 'loading'
                                  ? t('settings.provider.geminiLoadingModels')
                                  : geminiDiscovery.data
                                    ? t('settings.provider.geminiRefreshModels')
                                    : t('settings.provider.geminiFetchModels')}
                              </span>
                            </button>
                          </div>

                          {!hasGeminiSavedOrEnvKey && (
                            <p className="rounded-md border border-ois-border bg-ois-surface-subtle p-2.5 text-xs leading-relaxed text-ois-text-secondary">
                              {t('settings.provider.geminiKeyRequiredHint')}
                            </p>
                          )}

                          {geminiDiscovery.status === 'error' && geminiDiscovery.error && (
                            <div className="rounded-md border border-ois-status-critical-border bg-ois-surface-subtle p-2.5">
                              <StatusIndicator tone="critical" label={geminiDiscovery.error} />
                            </div>
                          )}

                          {isSavedGeminiModelUnavailable && (
                            <div className="flex items-start gap-2 rounded-md border border-ois-status-critical-border bg-ois-surface-subtle p-2.5 text-xs text-ois-text">
                              <AlertTriangle
                                className="h-4 w-4 shrink-0 text-ois-status-critical mt-0.5"
                                aria-hidden="true"
                              />
                              <span>
                                {t('settings.provider.geminiSavedModelUnavailable', {
                                  model: form.model,
                                })}
                              </span>
                            </div>
                          )}

                          {/* Currently selected/saved model card */}
                          <div className="rounded-md border border-ois-border bg-ois-surface-subtle p-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-0.5">
                                {form.model ? (
                                  <>
                                    <div className="text-xs font-semibold text-ois-text truncate">
                                      {matchedGeminiModel?.displayName ?? form.model}
                                    </div>
                                    <div
                                      dir="ltr"
                                      className="text-[11px] font-mono text-ois-text-muted truncate"
                                    >
                                      {matchedGeminiModel?.id ?? form.model}
                                    </div>
                                  </>
                                ) : (
                                  <div className="text-xs text-ois-text-muted">
                                    {hasGeminiSavedOrEnvKey && !geminiDiscovery.data
                                      ? t('settings.provider.geminiFetchHint')
                                      : t('settings.provider.geminiSelectPlaceholder')}
                                  </div>
                                )}
                              </div>

                              {geminiDiscovery.data && (
                                <button
                                  type="button"
                                  aria-expanded={isGeminiPickerOpen}
                                  onClick={() =>
                                    setIsGeminiPickerOpen((prev) => !prev)
                                  }
                                  className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded border border-ois-border bg-ois-surface px-2 py-1 text-[11px] font-medium text-ois-text hover:bg-ois-surface-hover focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                                >
                                  <span>
                                    {isGeminiPickerOpen
                                      ? t('settings.provider.geminiClosePicker')
                                      : t('settings.provider.geminiChangeModel')}
                                  </span>
                                  <ChevronDown
                                    className={`h-3 w-3 transition-transform ${
                                      isGeminiPickerOpen ? 'rotate-180' : ''
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>

                            {matchedGeminiModel && (
                              <div className="pt-2 border-t border-ois-border-subtle space-y-1.5 text-[11px]">
                                {matchedGeminiModel.description && (
                                  <p className="text-ois-text-secondary leading-relaxed line-clamp-2">
                                    {matchedGeminiModel.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {matchedGeminiModel.supportedMethods.map((method) => (
                                    <span
                                      key={method}
                                      dir="ltr"
                                      className="rounded border border-ois-border bg-ois-surface px-1.5 py-0.5 font-mono text-[10px] text-ois-text-secondary"
                                    >
                                      {method}
                                    </span>
                                  ))}
                                  {matchedGeminiModel.compatible && (
                                    <span className="rounded border border-ois-border bg-ois-surface px-1.5 py-0.5 text-[10px] font-medium text-ois-text">
                                      {t('settings.provider.geminiStreamingBadge')}
                                    </span>
                                  )}
                                </div>
                                {(matchedGeminiModel.inputTokenLimit !== null ||
                                  matchedGeminiModel.outputTokenLimit !== null) && (
                                  <div className="flex flex-wrap items-center gap-3 text-ois-text-muted">
                                    <span className="font-medium text-ois-text-secondary">
                                      {t('settings.provider.geminiTokenLimitsLabel')}:
                                    </span>
                                    {matchedGeminiModel.inputTokenLimit !== null && (
                                      <span>
                                        {t('settings.provider.geminiInputTokens', {
                                          count: formatNumber(
                                            matchedGeminiModel.inputTokenLimit,
                                          ),
                                        })}
                                      </span>
                                    )}
                                    {matchedGeminiModel.outputTokenLimit !== null && (
                                      <span>
                                        {t('settings.provider.geminiOutputTokens', {
                                          count: formatNumber(
                                            matchedGeminiModel.outputTokenLimit,
                                          ),
                                        })}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Searchable Live Model Dropdown */}
                          {geminiDiscovery.data && isGeminiPickerOpen && (
                            <div className="rounded-md border border-ois-border bg-ois-surface p-2.5 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[11px] text-ois-text-muted">
                                <span>
                                  {t('settings.provider.geminiCompatibleCount', {
                                    count: formatNumber(allCompatibleGeminiCount),
                                  })}
                                </span>
                              </div>

                              <div className="relative">
                                <Search
                                  className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ois-text-muted"
                                  aria-hidden="true"
                                />
                                <input
                                  type="search"
                                  value={geminiSearch}
                                  onChange={(e) => setGeminiSearch(e.target.value)}
                                  placeholder={t('settings.provider.geminiSearchPlaceholder')}
                                  aria-label={t('settings.provider.geminiSearchPlaceholder')}
                                  className="w-full rounded-md border border-ois-border bg-ois-surface-subtle ps-8 pe-3 py-1.5 text-xs text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                                />
                              </div>

                              {allCompatibleGeminiCount === 0 ? (
                                <p className="py-2 text-xs text-ois-text-muted">
                                  {t('settings.provider.geminiNoCompatible')}
                                </p>
                              ) : compatibleGeminiModels.length === 0 ? (
                                <p className="py-2 text-xs text-ois-text-muted">
                                  {t('settings.provider.geminiNoMatches')}
                                </p>
                              ) : (
                                <div
                                  role="listbox"
                                  aria-label={t('settings.provider.modelLabel')}
                                  className="max-h-52 overflow-y-auto space-y-1 pe-0.5"
                                >
                                  {compatibleGeminiModels.map((modelItem) => {
                                    const isSelected =
                                      matchedGeminiModel?.id === modelItem.id ||
                                      form.model.trim() === modelItem.id;
                                    return (
                                      <button
                                        key={modelItem.id}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => {
                                          updateForm('gemini', {
                                            model: modelItem.id,
                                            feedback: null,
                                          });
                                          setIsGeminiPickerOpen(false);
                                        }}
                                        className={`w-full rounded-md border p-2 text-start transition-colors focus-visible:outline-2 focus-visible:outline-ois-focus-ring ${
                                          isSelected
                                            ? 'border-ois-accent bg-ois-surface-subtle'
                                            : 'border-transparent hover:border-ois-border hover:bg-ois-surface-subtle'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-medium text-ois-text truncate">
                                            {modelItem.displayName}
                                          </span>
                                          {isSelected && (
                                            <Check
                                              className="h-3.5 w-3.5 shrink-0 text-ois-accent"
                                              aria-hidden="true"
                                            />
                                          )}
                                        </div>
                                        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ois-text-muted">
                                          <span dir="ltr" className="font-mono truncate">
                                            {modelItem.id}
                                          </span>
                                          {modelItem.inputTokenLimit !== null && (
                                            <span>
                                              {t('settings.provider.geminiInputTokens', {
                                                count: formatNumber(
                                                  modelItem.inputTokenLimit,
                                                ),
                                              })}
                                            </span>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              {incompatibleGeminiModels.length > 0 && (
                                <div className="pt-2 border-t border-ois-border-subtle space-y-1.5">
                                  <button
                                    type="button"
                                    aria-expanded={showIncompatibleGemini}
                                    onClick={() =>
                                      setShowIncompatibleGemini((prev) => !prev)
                                    }
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-ois-text-muted hover:text-ois-text"
                                  >
                                    <ChevronDown
                                      className={`h-3 w-3 transition-transform ${
                                        showIncompatibleGemini ? 'rotate-180' : ''
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {t('settings.provider.geminiIncompatibleToggle', {
                                        count: formatNumber(incompatibleGeminiModels.length),
                                      })}
                                    </span>
                                  </button>

                                  {showIncompatibleGemini && (
                                    <ul className="space-y-1 max-h-32 overflow-y-auto">
                                      {incompatibleGeminiModels.map((item) => (
                                        <li
                                          key={item.id}
                                          className="rounded border border-ois-border-subtle bg-ois-surface-subtle px-2 py-1.5 text-[11px] text-ois-text-muted"
                                        >
                                          <div dir="ltr" className="font-mono text-ois-text-secondary truncate">
                                            {item.id}
                                          </div>
                                          {item.incompatibilityReason && (
                                            <div className="mt-0.5">
                                              {item.incompatibilityReason}
                                            </div>
                                          )}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`ai-model-${provider}`}
                            className="block text-xs font-medium text-ois-text"
                          >
                            {t('settings.provider.modelLabel')}
                          </label>
                          <input
                            id={`ai-model-${provider}`}
                            type="text"
                            dir="ltr"
                            list={`ai-models-list-${provider}`}
                            value={form.model}
                            onChange={(e) => updateForm(provider, { model: e.target.value })}
                            placeholder={summary.effectiveModel}
                            className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-mono text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          />
                          <datalist id={`ai-models-list-${provider}`}>
                            {NON_GEMINI_MODEL_SUGGESTIONS[provider].map((modelId) => (
                              <option key={modelId} value={modelId} />
                            ))}
                          </datalist>
                        </div>
                      )}

                      {/* Base URL (always visible for Ollama; progressive disclosure for Gemini/OpenAI) */}
                      {!isOllama && (
                        <button
                          type="button"
                          onClick={() =>
                            updateForm(provider, { showAdvanced: !form.showAdvanced })
                          }
                          aria-expanded={form.showAdvanced}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-ois-text-secondary hover:text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring rounded"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              form.showAdvanced ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                          <span>{t('settings.provider.advancedToggle')}</span>
                        </button>
                      )}

                      {(isOllama || form.showAdvanced) && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`ai-url-${provider}`}
                            className="block text-xs font-medium text-ois-text"
                          >
                            {t('settings.provider.baseUrlLabel')}
                          </label>
                          <input
                            id={`ai-url-${provider}`}
                            type="url"
                            dir="ltr"
                            value={form.baseUrl}
                            onChange={(e) =>
                              updateForm(provider, { baseUrl: e.target.value })
                            }
                            placeholder={summary.effectiveBaseUrl}
                            className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-mono text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          />
                        </div>
                      )}

                      <dl className="text-xs space-y-1 pt-2 border-t border-ois-border-subtle">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ois-text-muted">
                            {t('settings.provider.credentialSource')}
                          </dt>
                          <dd className="font-medium text-ois-text">{credentialSourceText}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ois-text-muted">
                            {t('settings.provider.lastTest')}
                          </dt>
                          <dd className="font-medium text-ois-text">
                            {summary.lastTestedAt
                              ? `${
                                  summary.lastTestStatus === 'ok'
                                    ? t('settings.provider.testPassed')
                                    : t('settings.provider.testFailed')
                                } · ${formatDateTime(summary.lastTestedAt)}`
                              : t('settings.provider.neverTested')}
                          </dd>
                        </div>
                      </dl>

                      {form.feedback && (
                        <div className="rounded-md border border-ois-border bg-ois-surface-subtle p-2.5">
                          <StatusIndicator
                            tone={form.feedback.tone}
                            label={form.feedback.message}
                          />
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-ois-border-subtle flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!isPersistenceConnected || form.isSaving || form.isClearing}
                        onClick={() => void handleSaveProvider(provider)}
                        className="inline-flex min-h-[34px] items-center justify-center rounded-md bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                      >
                        {form.isSaving
                          ? t('settings.provider.saving')
                          : t('settings.provider.save')}
                      </button>

                      <button
                        type="button"
                        disabled={form.isTesting || form.isSaving}
                        onClick={() => void handleTestProvider(provider)}
                        className="inline-flex min-h-[34px] items-center justify-center rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                      >
                        {form.isTesting
                          ? t('settings.provider.testing')
                          : t('settings.provider.test')}
                      </button>

                      {form.confirmClear ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={form.isClearing}
                            onClick={() => void handleClearProvider(provider)}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-md bg-ois-status-critical px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                          >
                            {t('settings.provider.confirmClear')}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateForm(provider, { confirmClear: false })}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-md border border-ois-border px-2.5 py-1.5 text-xs text-ois-text-secondary"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            !isPersistenceConnected ||
                            (!summary.updatedAt && !summary.hasStoredApiKey) ||
                            form.isSaving ||
                            form.isClearing
                          }
                          onClick={() => updateForm(provider, { confirmClear: true })}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md border border-ois-border bg-ois-surface px-2.5 py-1.5 text-xs font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-status-critical disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('settings.provider.clear')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </Surface>
    </div>
  );
}
