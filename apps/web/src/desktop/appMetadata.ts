import { Activity, SlidersHorizontal } from 'lucide-react';
import type { DesktopAppId, DesktopAppMetadata } from './types.ts';

export const DESKTOP_APP_METADATA: Record<DesktopAppId, DesktopAppMetadata> = {
  'system-status': {
    id: 'system-status',
    title: 'System Status',
    subtitle: 'Live API & database readiness',
    description: 'Inspect backend liveness, PostgreSQL connectivity, and shared contract health.',
    category: 'Operations',
    icon: Activity,
    defaultSize: { width: 820, height: 540 },
    minSize: { minWidth: 420, minHeight: 320 },
  },
  settings: {
    id: 'settings',
    title: 'Settings',
    subtitle: 'Theme & workspace preferences',
    description: 'Configure light/dark appearance and review active desktop session settings.',
    category: 'Preferences',
    icon: SlidersHorizontal,
    defaultSize: { width: 720, height: 480 },
    minSize: { minWidth: 380, minHeight: 300 },
  },
};

export function getDesktopAppMeta(id: DesktopAppId): DesktopAppMetadata {
  return DESKTOP_APP_METADATA[id];
}
