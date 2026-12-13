import type { ComponentType } from 'react';
import { ChiefAiApp } from '../apps/chief-ai/ChiefAiApp.tsx';
import { DiscoveryApp } from '../apps/discovery/DiscoveryApp.tsx';
import { SettingsApp } from '../apps/settings/SettingsApp.tsx';
import { SystemStatusApp } from '../apps/system-status/SystemStatusApp.tsx';
import { DESKTOP_APP_METADATA } from './appMetadata.ts';
import type { DesktopAppDefinition, DesktopAppId } from './types.ts';

const DESKTOP_APP_COMPONENTS: Record<DesktopAppId, ComponentType> = {
  discovery: DiscoveryApp,
  'chief-ai': ChiefAiApp,
  'system-status': SystemStatusApp,
  settings: SettingsApp,
};

const DESKTOP_APP_ORDER: readonly DesktopAppId[] = [
  'discovery',
  'chief-ai',
  'system-status',
  'settings',
];

export const DESKTOP_APPS: readonly DesktopAppDefinition[] = DESKTOP_APP_ORDER.map((id) => ({
  ...DESKTOP_APP_METADATA[id],
  component: DESKTOP_APP_COMPONENTS[id],
}));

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
