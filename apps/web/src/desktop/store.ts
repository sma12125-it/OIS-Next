import { create } from 'zustand';
import {
  applyThemeToDocument,
  resetThemeToSystemPreference,
  resolveInitialTheme,
  type ThemeMode,
} from '@ois/ui';
import type { DesktopAppId } from './types.ts';

export interface DesktopState {
  openAppIds: DesktopAppId[];
  activeAppId: DesktopAppId | null;
  theme: ThemeMode;
  openApp: (id: DesktopAppId) => void;
  closeApp: (id: DesktopAppId) => void;
  setActiveApp: (id: DesktopAppId | null) => void;
  setTheme: (theme: ThemeMode) => void;
  resetThemeToSystem: () => void;
}

export const useDesktopStore = create<DesktopState>()((set) => ({
  openAppIds: ['system-status'],
  activeAppId: 'system-status',
  theme: resolveInitialTheme(),

  openApp: (id) =>
    set((state) => {
      const openAppIds = state.openAppIds.includes(id)
        ? state.openAppIds
        : [...state.openAppIds, id];
      return {
        openAppIds,
        activeAppId: id,
      };
    }),

  closeApp: (id) =>
    set((state) => {
      const openAppIds = state.openAppIds.filter((openId) => openId !== id);
      const activeAppId =
        state.activeAppId === id
          ? openAppIds[openAppIds.length - 1] ?? null
          : state.activeAppId;
      return {
        openAppIds,
        activeAppId,
      };
    }),

  setActiveApp: (id) =>
    set((state) => {
      if (id === null) {
        return { activeAppId: null };
      }
      const openAppIds = state.openAppIds.includes(id)
        ? state.openAppIds
        : [...state.openAppIds, id];
      return {
        openAppIds,
        activeAppId: id,
      };
    }),

  setTheme: (theme) => {
    applyThemeToDocument(theme);
    set({ theme });
  },

  resetThemeToSystem: () => {
    const theme = resetThemeToSystemPreference();
    set({ theme });
  },
}));
