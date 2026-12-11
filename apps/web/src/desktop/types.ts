import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type DesktopAppId = 'system-status' | 'settings';

export type DesktopAppCategory = 'Operations' | 'Preferences';

export interface DesktopAppDefinition {
  id: DesktopAppId;
  title: string;
  subtitle: string;
  description: string;
  category: DesktopAppCategory;
  icon: LucideIcon;
  component: ComponentType;
}
