import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { KeyValueRow, StatusIndicator, Surface, type SemanticTone } from '@ois/ui';
import { fetchRuntimeHealth, type HealthSnapshot } from '../../lib/healthClient.ts';

function formatUptime(seconds: number): string {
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

function formatTimestamp(isoString: string): string {
  try {
    return new Date(isoString).toLocaleString(undefined, {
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

function getDatabaseTone(status: 'connected' | 'unconfigured' | 'unavailable'): {
  tone: SemanticTone;
  label: string;
} {
  switch (status) {
    case 'connected':
      return { tone: 'nominal', label: 'Connected' };
    case 'unconfigured':
      return { tone: 'attention', label: 'Not Configured' };
    case 'unavailable':
      return { tone: 'critical', label: 'Unavailable' };
  }
}

export function SystemStatusApp() {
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
        error instanceof Error ? error.message : 'Unable to reach backend health endpoints.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const databaseHealth = health?.readiness.checks.database;
  const dbStatusMeta = databaseHealth ? getDatabaseTone(databaseHealth.status) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-ois-text text-balance">
            Runtime &amp; Database Readiness
          </h2>
          <p className="text-sm text-ois-text-muted">
            Live responses from <span className="font-mono">/api/v1/health/live</span> and{' '}
            <span className="font-mono">/api/v1/health/ready</span> validated against{' '}
            <span className="font-mono">@ois/contracts</span>.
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
          <span>{isLoading ? 'Checking…' : 'Check Readiness'}</span>
        </button>
      </div>

      {errorMessage && (
        <Surface className="p-5 border-ois-status-critical-border">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <StatusIndicator tone="critical" label="Backend Health Request Failed" />
            <span className="text-xs font-mono text-ois-text-muted">/api/v1/health/*</span>
          </div>
          <p className="mt-2 text-sm text-ois-text-secondary">{errorMessage}</p>
        </Surface>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
        <Surface as="section" aria-label="Backend API Liveness" className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">Backend API Liveness</h3>
                <p className="text-xs font-mono text-ois-text-muted">GET /api/v1/health/live</p>
              </div>
              {health ? (
                <StatusIndicator tone="nominal" label="Operational" />
              ) : (
                <StatusIndicator
                  tone="neutral"
                  label={isLoading ? 'Probing…' : 'Unavailable'}
                />
              )}
            </div>

            {health ? (
              <dl className="mt-2">
                <KeyValueRow label="Service" value={health.liveness.service} mono />
                <KeyValueRow label="Version" value={health.liveness.version} mono />
                <KeyValueRow label="Environment" value={health.liveness.environment} mono />
                <KeyValueRow
                  label="Process Uptime"
                  value={formatUptime(health.liveness.uptimeSeconds)}
                  mono
                />
                <KeyValueRow
                  label="Last Verified"
                  value={formatTimestamp(health.liveness.timestamp)}
                  mono
                />
              </dl>
            ) : (
              <div className="py-8 text-sm text-ois-text-muted">
                {isLoading
                  ? 'Requesting API liveness contract…'
                  : 'No liveness response available.'}
              </div>
            )}
          </div>
        </Surface>

        <Surface as="section" aria-label="PostgreSQL & Prisma Readiness" className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">
                  PostgreSQL &amp; Prisma Readiness
                </h3>
                <p className="text-xs font-mono text-ois-text-muted">GET /api/v1/health/ready</p>
              </div>
              {dbStatusMeta ? (
                <StatusIndicator tone={dbStatusMeta.tone} label={dbStatusMeta.label} />
              ) : (
                <StatusIndicator
                  tone="neutral"
                  label={isLoading ? 'Probing…' : 'Unavailable'}
                />
              )}
            </div>

            {health && databaseHealth ? (
              <dl className="mt-2">
                <KeyValueRow
                  label="Overall Readiness"
                  value={
                    health.readiness.status === 'ready'
                      ? `Ready (HTTP ${health.readinessHttpStatus})`
                      : `Degraded (HTTP ${health.readinessHttpStatus})`
                  }
                  mono
                />
                <KeyValueRow label="Database Provider" value="PostgreSQL" />
                <KeyValueRow label="Data Access Layer" value="Prisma ORM" />
                <KeyValueRow
                  label="Connection String"
                  value={databaseHealth.configured ? 'Configured' : 'Not Configured'}
                />
                <KeyValueRow
                  label="Probe Latency"
                  value={databaseHealth.latencyMs !== null ? `${databaseHealth.latencyMs} ms` : '—'}
                  mono
                />
              </dl>
            ) : (
              <div className="py-8 text-sm text-ois-text-muted">
                {isLoading
                  ? 'Evaluating database readiness contract…'
                  : 'No readiness response available.'}
              </div>
            )}
          </div>

          {databaseHealth && (
            <div className="mt-4 pt-4 border-t border-ois-border-subtle">
              <p className="text-sm text-ois-text-secondary">{databaseHealth.message}</p>
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
