import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  applyThemeToDocument,
  KeyValueRow,
  resolveInitialTheme,
  StatusIndicator,
  Surface,
  ThemeSwitch,
  type SemanticTone,
  type ThemeMode,
} from '@ois/ui';
import { fetchRuntimeHealth, type HealthSnapshot } from './lib/healthClient.ts';

interface WorkspaceLayer {
  path: string;
  packageName: string;
  role: string;
  scope: string;
}

const WORKSPACE_LAYERS: readonly WorkspaceLayer[] = [
  {
    path: 'apps/web',
    packageName: '@ois/web',
    role: 'React + TypeScript entry client',
    scope: 'UI shell, light/dark theme tokens, runtime health view',
  },
  {
    path: 'apps/api',
    packageName: '@ois/api',
    role: 'Node.js + Express backend service',
    scope: 'Health endpoints, Zod response enforcement, Prisma data access',
  },
  {
    path: 'packages/contracts',
    packageName: '@ois/contracts',
    role: 'Shared Zod & TypeScript contracts',
    scope: 'Liveness & readiness schemas shared across client and server',
  },
  {
    path: 'packages/ui',
    packageName: '@ois/ui',
    role: 'Reusable UI primitives & theme tokens',
    scope: 'Surface, KeyValueRow, StatusIndicator, ThemeSwitch',
  },
  {
    path: 'packages/config',
    packageName: '@ois/config',
    role: 'Environment schema & runtime defaults',
    scope: 'Zod-validated server config with zero hardcoded credentials',
  },
  {
    path: 'infrastructure/docker',
    packageName: '—',
    role: 'Local PostgreSQL container definition',
    scope: 'PostgreSQL 16 Compose service with healthcheck and volume',
  },
  {
    path: 'docs/*',
    packageName: '—',
    role: 'Architecture, ADRs, roadmap & task specs',
    scope: 'Governing technical documentation for OIS Next milestones',
  },
];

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

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0b0f14] dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111722]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#overview"
            className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            OIS Next
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              Overview
            </a>
            <a
              href="#health"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              Runtime Health
            </a>
            <a
              href="#architecture"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              Architecture
            </a>
          </nav>

          <div className="shrink-0">
            <ThemeSwitch theme={theme} onChange={setTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 space-y-10">
        <section id="overview" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Milestone M0-001</span>
            <span aria-hidden="true">·</span>
            <span>Repository Bootstrap &amp; Runtime Skeleton</span>
          </div>

          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 text-balance sm:text-4xl dark:text-slate-100">
            AI Organization Operating Environment
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            This foundation establishes the separated TypeScript workspace architecture, shared Zod
            contracts, Express API runtime, and PostgreSQL/Prisma readiness layer for OIS Next.
            Internal OIS applications, authentication, and workspace orchestration will build on top
            of this verified baseline.
          </p>
        </section>

        <section id="health" aria-labelledby="health-heading" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2
                id="health-heading"
                className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Runtime &amp; Database Readiness
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Live responses from <span className="font-mono">/api/v1/health/live</span> and{' '}
                <span className="font-mono">/api/v1/health/ready</span> validated against{' '}
                <span className="font-mono">@ois/contracts</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadHealth()}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isLoading ? 'Checking…' : 'Check Readiness'}</span>
            </button>
          </div>

          {errorMessage && (
            <Surface className="p-5 border-rose-200 dark:border-rose-900/60">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <StatusIndicator tone="critical" label="Backend Health Request Failed" />
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  /api/v1/health/*
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{errorMessage}</p>
            </Surface>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
            <Surface as="article" className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Backend API Liveness
                    </h3>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      GET /api/v1/health/live
                    </p>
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
                  <div className="py-8 text-sm text-slate-500 dark:text-slate-400">
                    {isLoading
                      ? 'Requesting API liveness contract…'
                      : 'No liveness response available.'}
                  </div>
                )}
              </div>
            </Surface>

            <Surface as="article" className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      PostgreSQL &amp; Prisma Readiness
                    </h3>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      GET /api/v1/health/ready
                    </p>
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
                      value={
                        databaseHealth.latencyMs !== null ? `${databaseHealth.latencyMs} ms` : '—'
                      }
                      mono
                    />
                  </dl>
                ) : (
                  <div className="py-8 text-sm text-slate-500 dark:text-slate-400">
                    {isLoading
                      ? 'Evaluating database readiness contract…'
                      : 'No readiness response available.'}
                  </div>
                )}
              </div>

              {databaseHealth && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {databaseHealth.message}
                  </p>
                </div>
              )}
            </Surface>
          </div>
        </section>

        <section id="architecture" aria-labelledby="architecture-heading" className="space-y-4">
          <div className="space-y-1">
            <h2
              id="architecture-heading"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Workspace Architecture
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Clean separation across frontend, backend, shared contracts, infrastructure, and
              documentation.
            </p>
          </div>

          <Surface className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                    <th scope="col" className="py-3 px-4">
                      Location
                    </th>
                    <th scope="col" className="py-3 px-4">
                      Workspace
                    </th>
                    <th scope="col" className="py-3 px-4">
                      Responsibility
                    </th>
                    <th scope="col" className="py-3 px-4">
                      M0-001 Scope
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
                  {WORKSPACE_LAYERS.map((layer) => (
                    <tr
                      key={layer.path}
                      className="hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 font-mono text-xs text-slate-900 whitespace-nowrap dark:text-slate-100">
                        {layer.path}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {layer.packageName}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        {layer.role}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {layer.scope}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Surface>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111722]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:text-slate-400">
          <span>OIS Next · AI Organization Operating Environment</span>
          <span>Task OIS-NEXT-M0-001 · Foundation Baseline</span>
        </div>
      </footer>
    </div>
  );
}
