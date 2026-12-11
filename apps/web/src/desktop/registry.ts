import { Activity, SlidersHorizontal } from 'lucide-react';
import { SettingsApp } from '../apps/settings/SettingsApp.tsx';
import { SystemStatusApp } from '../apps/system-status/SystemStatusApp.tsx';
import type { DesktopAppDefinition, DesktopAppId } from './types.ts';

export const DESKTOP_APPS: readonly DesktopAppDefinition[] = [
  {
    id: 'system-status',
    title: 'System Status',
    subtitle: 'Live API & database readiness',
    description: 'Inspect backend liveness, PostgreSQL connectivity, and shared contract health.',
    category: 'Operations',
    icon: Activity,
    component: SystemStatusApp,
  },
  {
    id: 'settings',
    title: 'Settings',
    subtitle: 'Theme & workspace preferences',
    description: 'Configure light/dark appearance and review active desktop session settings.',
    category: 'Preferences',
    icon: SlidersHorizontal,
    component: SettingsApp,
  },
];

export const DESKTOP_APP_MAP: Record<DesktopAppId, DesktopAppDefinition> = DESKTOP_APPS.reduce(
  (acc, app) => {
    acc[app.id] = app;
    return acc;
  },
  {} as Record<DesktopAppId, DesktopAppDefinition>,
);

export function getDesktopApp(id: DesktopAppId): DesktopAppDefinition {
  return DESKTOP_APP_MAP[id];
}
