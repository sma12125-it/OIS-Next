import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { KeyValueRow, StatusIndicator, Surface, type SemanticTone } from '@ois/ui';
import { useTranslation, type TranslatorHook } from '../../i18n/index.ts';
import { fetchRuntimeHealth, type HealthSnapshot } from '../../lib/healthClient.ts';

function getDatabaseStatusMeta(
  status: 'connected' | 'unconfigured' | 'unavailable',
  t: TranslatorHook['t'],
): {
  tone: SemanticTone;
  label: string;
  message: string;
} {
  switch (status) {
    case 'connected':
      return {
        tone: 'nominal',
        label: t('common.connected'),
        message: t('systemStatus.dbMessageConnected'),
      };
    case 'unconfigured':
      return {
        tone: 'attention',
        label: t('common.notConfigured'),
        message: t('systemStatus.dbMessageUnconfigured'),
      };
    case 'unavailable':
      return {
        tone: 'critical',
        label: t('common.unavailable'),
        message: t('systemStatus.dbMessageUnavailable'),
      };
  }
}

export function SystemStatusApp() {
  const { t, formatDateTime, formatNumber, formatUptime } = useTranslation();
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const snapshot = await fetchRuntimeHealth();
      setHealth(snapshot);
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message.trim()
          ? error.message
          : t('systemStatus.requestFailedFallback'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const databaseHealth = health?.readiness.checks.database;
  const dbStatusMeta = databaseHealth ? getDatabaseStatusMeta(databaseHealth.status, t) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-ois-text text-balance">
            {t('systemStatus.heading')}
          </h2>
          <p className="text-sm text-ois-text-muted">
            {t('systemStatus.subheading', {
              liveEndpoint: '/api/v1/health/live',
              readyEndpoint: '/api/v1/health/ready',
              contractsPkg: '@ois/contracts',
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={isLoading}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-ois-accent px-4 py-2 text-sm font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
        >
          <RefreshCw
            className={`h-4 w-4 shrink-0 ${isLoading ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isLoading ? t('systemStatus.checking') : t('systemStatus.checkReadiness')}
          </span>
        </button>
      </div>

      {errorMessage && (
        <Surface className="p-5 border-ois-status-critical-border">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <StatusIndicator tone="critical" label={t('systemStatus.requestFailed')} />
            <span dir="ltr" className="text-xs font-mono text-ois-text-muted">
              /api/v1/health/*
            </span>
          </div>
          <p className="mt-2 text-sm text-ois-text-secondary">{errorMessage}</p>
        </Surface>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
        <Surface
          as="section"
          aria-label={t('systemStatus.apiLiveness')}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">
                  {t('systemStatus.apiLiveness')}
                </h3>
                <p dir="ltr" className="text-xs font-mono text-ois-text-muted text-start">
                  GET /api/v1/health/live
                </p>
              </div>
              {health ? (
                <StatusIndicator tone="nominal" label={t('systemStatus.operational')} />
              ) : (
                <StatusIndicator
                  tone="neutral"
                  label={isLoading ? t('systemStatus.probing') : t('common.unavailable')}
                />
              )}
            </div>

            {health ? (
              <dl className="mt-2">
                <KeyValueRow
                  label={t('systemStatus.service')}
                  value={
                    <span dir="ltr" className="inline-block">
                      {health.liveness.service}
                    </span>
                  }
                  mono
                />
                <KeyValueRow
                  label={t('systemStatus.version')}
                  value={
                    <span dir="ltr" className="inline-block">
                      {health.liveness.version}
                    </span>
                  }
                  mono
                />
                <KeyValueRow
                  label={t('systemStatus.environment')}
                  value={
                    <span dir="ltr" className="inline-block">
                      {health.liveness.environment}
                    </span>
                  }
                  mono
                />
                <KeyValueRow
                  label={t('systemStatus.uptime')}
                  value={formatUptime(health.liveness.uptimeSeconds)}
                  mono
                />
                <KeyValueRow
                  label={t('systemStatus.lastVerified')}
                  value={formatDateTime(health.liveness.timestamp)}
                  mono
                />
              </dl>
            ) : (
              <div className="py-8 text-sm text-ois-text-muted">
                {isLoading ? t('systemStatus.probingLiveness') : t('systemStatus.noLiveness')}
              </div>
            )}
          </div>
        </Surface>

        <Surface
          as="section"
          aria-label={t('systemStatus.dbReadiness')}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">
                  {t('systemStatus.dbReadiness')}
                </h3>
                <p dir="ltr" className="text-xs font-mono text-ois-text-muted text-start">
                  GET /api/v1/health/ready
                </p>
              </div>
              {dbStatusMeta ? (
                <StatusIndicator tone={dbStatusMeta.tone} label={dbStatusMeta.label} />
              ) : (
                <StatusIndicator
                  tone="neutral"
                  label={isLoading ? t('systemStatus.probing') : t('common.unavailable')}
                />
              )}
            </div>

            {health && databaseHealth ? (
              <dl className="mt-2">
                <KeyValueRow
                  label={t('systemStatus.overallReadiness')}
                  value={
                    health.readiness.status === 'ready'
                      ? t('systemStatus.readyHttp', { code: health.readinessHttpStatus })
                      : t('systemStatus.degradedHttp', { code: health.readinessHttpStatus })
                  }
                  mono
                />
                <KeyValueRow
                  label={t('systemStatus.dbProvider')}
                  value={t('systemStatus.dbProviderValue')}
                />
                <KeyValueRow
                  label={t('systemStatus.dataAccessLayer')}
                  value={t('systemStatus.dataAccessLayerValue')}
                />
                <KeyValueRow
                  label={t('systemStatus.connectionString')}
                  value={
                    databaseHealth.configured
                      ? t('common.configured')
                      : t('common.notConfigured')
                  }
                />
                <KeyValueRow
                  label={t('systemStatus.probeLatency')}
                  value={
                    databaseHealth.latencyMs !== null
                      ? t('systemStatus.latencyMs', {
                          ms: formatNumber(databaseHealth.latencyMs),
                        })
                      : '—'
                  }
                  mono
                />
              </dl>
            ) : (
              <div className="py-8 text-sm text-ois-text-muted">
                {isLoading ? t('systemStatus.probingDb') : t('systemStatus.noDbResponse')}
              </div>
            )}
          </div>

          {dbStatusMeta && (
            <div className="mt-4 pt-4 border-t border-ois-border-subtle">
              <p className="text-sm text-ois-text-secondary">{dbStatusMeta.message}</p>
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
