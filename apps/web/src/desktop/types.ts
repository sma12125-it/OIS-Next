import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type DesktopAppId = 'system-status' | 'settings';

export type DesktopAppCategory = 'Operations' | 'Preferences';

export interface WindowSize {
  width: number;
  height: number;
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowConstraints {
  minWidth: number;
  minHeight: number;
}

export interface DesktopAppMetadata {
  id: DesktopAppId;
  title: string;
  subtitle: string;
  description: string;
  category: DesktopAppCategory;
  icon: LucideIcon;
  defaultSize: WindowSize;
  minSize: WindowConstraints;
}

export interface DesktopAppDefinition extends DesktopAppMetadata {
  component: ComponentType;
}

export interface DesktopWindowState {
  appId: DesktopAppId;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  bounds: WindowBounds;
}

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
