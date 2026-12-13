import { Activity, Compass, SlidersHorizontal, Target } from 'lucide-react';
import type { TranslationKey } from '../i18n/index.ts';
import type { DesktopAppId, DesktopAppMetadata } from './types.ts';

export const DESKTOP_APP_METADATA: Record<DesktopAppId, DesktopAppMetadata> = {
  discovery: {
    id: 'discovery',
    title: 'Discovery',
    subtitle: 'Business goal & structured analysis',
    description:
      'Transform ideas and business problems into validated, versioned Business Goals ready for Consultation & Blueprint.',
    category: 'Strategy',
    icon: Target,
    defaultSize: { width: 1120, height: 700 },
    minSize: { minWidth: 420, minHeight: 420 },
  },
  'chief-ai': {
    id: 'chief-ai',
    title: 'Chief AI',
    subtitle: 'Strategic assistant & intake',
    description:
      'Clarify business objectives, explore operational problems, and structure strategic recommendations.',
    category: 'Intelligence',
    icon: Compass,
    defaultSize: { width: 980, height: 640 },
    minSize: { minWidth: 360, minHeight: 380 },
  },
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

const APP_TRANSLATION_KEYS: Record<
  DesktopAppId,
  {
    title: TranslationKey;
    subtitle: TranslationKey;
    description: TranslationKey;
    category: TranslationKey;
  }
> = {
  discovery: {
    title: 'apps.discovery.title',
    subtitle: 'apps.discovery.subtitle',
    description: 'apps.discovery.description',
    category: 'apps.discovery.category',
  },
  'chief-ai': {
    title: 'apps.chiefAi.title',
    subtitle: 'apps.chiefAi.subtitle',
    description: 'apps.chiefAi.description',
    category: 'apps.chiefAi.category',
  },
  'system-status': {
    title: 'apps.systemStatus.title',
    subtitle: 'apps.systemStatus.subtitle',
    description: 'apps.systemStatus.description',
    category: 'apps.systemStatus.category',
  },
  settings: {
    title: 'apps.settings.title',
    subtitle: 'apps.settings.subtitle',
    description: 'apps.settings.description',
    category: 'apps.settings.category',
  },
};

export function getLocalizedAppStrings(
  id: DesktopAppId,
  t: (key: TranslationKey) => string,
): { title: string; subtitle: string; description: string; category: string } {
  const keys = APP_TRANSLATION_KEYS[id];
  return {
    title: t(keys.title),
    subtitle: t(keys.subtitle),
    description: t(keys.description),
    category: t(keys.category),
  };
}
