import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type DesktopAppId = 'discovery' | 'chief-ai' | 'system-status' | 'settings';

export type DesktopAppCategory = 'Strategy' | 'Intelligence' | 'Operations' | 'Preferences';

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

export type WindowId = string;

export type WindowPresentationState = 'normal' | 'minimized' | 'maximized';

export interface DesktopWindowState {
  windowId: WindowId;
  appId: DesktopAppId;
  state: WindowPresentationState;
  restoreState?: Exclude<WindowPresentationState, 'minimized'>;
  restoreGeometry?: WindowBounds | null;
  zIndex: number;
  bounds: WindowBounds;
}

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
