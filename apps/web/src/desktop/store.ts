import { create } from 'zustand';
import {
  applyThemeToDocument,
  resetThemeToSystemPreference,
  resolveInitialTheme,
  type ThemeMode,
} from '@ois/ui';
import { getDesktopAppMeta } from './appMetadata.ts';
import type {
  DesktopAppId,
  DesktopWindowState,
  WindowBounds,
  WindowSize,
} from './types.ts';
import {
  clampWindowBounds,
  clampWindowPosition,
  computeInitialWindowBounds,
} from './windowGeometry.ts';

const BASE_Z_INDEX = 10;

function getHighestZIndex(windows: Partial<Record<DesktopAppId, DesktopWindowState>>): number {
  let maxZ = BASE_Z_INDEX - 1;
  for (const win of Object.values(windows)) {
    if (win && win.zIndex > maxZ) {
      maxZ = win.zIndex;
    }
  }
  return maxZ;
}

function findTopmostVisibleAppId(
  windows: Partial<Record<DesktopAppId, DesktopWindowState>>,
): DesktopAppId | null {
  let topWin: DesktopWindowState | null = null;
  for (const win of Object.values(windows)) {
    if (win && !win.isMinimized) {
      if (!topWin || win.zIndex > topWin.zIndex) {
        topWin = win;
      }
    }
  }
  return topWin ? topWin.appId : null;
}

function createInitialState(): {
  openAppIds: DesktopAppId[];
  activeAppId: DesktopAppId | null;
  windows: Partial<Record<DesktopAppId, DesktopWindowState>>;
} {
  const initialApp = getDesktopAppMeta('system-status');
  return {
    openAppIds: ['system-status'],
    activeAppId: 'system-status',
    windows: {
      'system-status': {
        appId: 'system-status',
        isMinimized: false,
        isMaximized: false,
        zIndex: BASE_Z_INDEX,
        bounds: computeInitialWindowBounds(initialApp, 0, null),
      },
    },
  };
}

export interface DesktopState {
  openAppIds: DesktopAppId[];
  activeAppId: DesktopAppId | null;
  windows: Partial<Record<DesktopAppId, DesktopWindowState>>;
  workspaceSize: WindowSize | null;
  theme: ThemeMode;

  openApp: (id: DesktopAppId) => void;
  closeApp: (id: DesktopAppId) => void;
  focusWindow: (id: DesktopAppId) => void;
  minimizeWindow: (id: DesktopAppId) => void;
  restoreWindow: (id: DesktopAppId) => void;
  maximizeWindow: (id: DesktopAppId) => void;
  toggleMaximizeWindow: (id: DesktopAppId) => void;
  moveWindow: (id: DesktopAppId, x: number, y: number) => void;
  resizeWindow: (id: DesktopAppId, bounds: WindowBounds) => void;
  minimizeAllWindows: () => void;
  toggleDockApp: (id: DesktopAppId) => void;
  setActiveApp: (id: DesktopAppId | null) => void;
  setWorkspaceSize: (size: WindowSize) => void;
  setTheme: (theme: ThemeMode) => void;
  resetThemeToSystem: () => void;
}

const initialDesktop = createInitialState();

export const useDesktopStore = create<DesktopState>()((set, get) => ({
  openAppIds: initialDesktop.openAppIds,
  activeAppId: initialDesktop.activeAppId,
  windows: initialDesktop.windows,
  workspaceSize: null,
  theme: resolveInitialTheme(),

  openApp: (id) =>
    set((state) => {
      const existing = state.windows[id];
      const nextZ = getHighestZIndex(state.windows) + 1;

      if (existing) {
        return {
          activeAppId: id,
          windows: {
            ...state.windows,
            [id]: {
              ...existing,
              isMinimized: false,
              zIndex: nextZ,
            },
          },
        };
      }

      const app = getDesktopAppMeta(id);
      const bounds = computeInitialWindowBounds(
        app,
        state.openAppIds.length,
        state.workspaceSize,
      );

      return {
        openAppIds: [...state.openAppIds, id],
        activeAppId: id,
        windows: {
          ...state.windows,
          [id]: {
            appId: id,
            isMinimized: false,
            isMaximized: false,
            zIndex: nextZ,
            bounds,
          },
        },
      };
    }),

  closeApp: (id) =>
    set((state) => {
      if (!state.windows[id]) {
        return state;
      }

      const nextWindows = { ...state.windows };
      delete nextWindows[id];
      const openAppIds = state.openAppIds.filter((openId) => openId !== id);
      const activeAppId =
        state.activeAppId === id
          ? findTopmostVisibleAppId(nextWindows)
          : state.activeAppId;

      return {
        openAppIds,
        activeAppId,
        windows: nextWindows,
      };
    }),

  focusWindow: (id) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing) {
        return state;
      }

      const highestZ = getHighestZIndex(state.windows);
      const alreadyOnTop = state.activeAppId === id && !existing.isMinimized && existing.zIndex === highestZ;
      if (alreadyOnTop) {
        return state;
      }

      return {
        activeAppId: id,
        windows: {
          ...state.windows,
          [id]: {
            ...existing,
            isMinimized: false,
            zIndex: existing.zIndex === highestZ ? highestZ : highestZ + 1,
          },
        },
      };
    }),

  minimizeWindow: (id) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing || existing.isMinimized) {
        return state;
      }

      const nextWindows: Partial<Record<DesktopAppId, DesktopWindowState>> = {
        ...state.windows,
        [id]: {
          ...existing,
          isMinimized: true,
        },
      };

      const activeAppId =
        state.activeAppId === id
          ? findTopmostVisibleAppId(nextWindows)
          : state.activeAppId;

      return {
        activeAppId,
        windows: nextWindows,
      };
    }),

  restoreWindow: (id) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing) {
        return state;
      }

      const nextZ = getHighestZIndex(state.windows) + 1;
      const app = getDesktopAppMeta(id);
      const clampedBounds = clampWindowBounds(
        existing.bounds,
        state.workspaceSize,
        app.minSize,
      );

      if (existing.isMinimized) {
        return {
          activeAppId: id,
          windows: {
            ...state.windows,
            [id]: {
              ...existing,
              isMinimized: false,
              zIndex: nextZ,
              bounds: clampedBounds,
            },
          },
        };
      }

      return {
        activeAppId: id,
        windows: {
          ...state.windows,
          [id]: {
            ...existing,
            isMaximized: false,
            zIndex: nextZ,
            bounds: clampedBounds,
          },
        },
      };
    }),

  maximizeWindow: (id) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing) {
        return state;
      }

      const nextZ = getHighestZIndex(state.windows) + 1;

      return {
        activeAppId: id,
        windows: {
          ...state.windows,
          [id]: {
            ...existing,
            isMinimized: false,
            isMaximized: true,
            zIndex: nextZ,
          },
        },
      };
    }),

  toggleMaximizeWindow: (id) => {
    const existing = get().windows[id];
    if (!existing) {
      return;
    }
    if (existing.isMaximized) {
      get().restoreWindow(id);
    } else {
      get().maximizeWindow(id);
    }
  },

  moveWindow: (id, x, y) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing || existing.isMaximized || existing.isMinimized) {
        return state;
      }

      const clampedPos = clampWindowPosition(
        x,
        y,
        { width: existing.bounds.width, height: existing.bounds.height },
        state.workspaceSize,
      );

      if (clampedPos.x === existing.bounds.x && clampedPos.y === existing.bounds.y) {
        return state;
      }

      return {
        windows: {
          ...state.windows,
          [id]: {
            ...existing,
            bounds: {
              ...existing.bounds,
              x: clampedPos.x,
              y: clampedPos.y,
            },
          },
        },
      };
    }),

  resizeWindow: (id, bounds) =>
    set((state) => {
      const existing = state.windows[id];
      if (!existing || existing.isMaximized || existing.isMinimized) {
        return state;
      }

      const app = getDesktopAppMeta(id);
      const nextBounds = clampWindowBounds(bounds, state.workspaceSize, app.minSize);

      return {
        windows: {
          ...state.windows,
          [id]: {
            ...existing,
            bounds: nextBounds,
          },
        },
      };
    }),

  minimizeAllWindows: () =>
    set((state) => {
      const nextWindows: Partial<Record<DesktopAppId, DesktopWindowState>> = {};
      let changed = false;

      for (const appId of state.openAppIds) {
        const win = state.windows[appId];
        if (win) {
          if (!win.isMinimized) {
            changed = true;
          }
          nextWindows[appId] = {
            ...win,
            isMinimized: true,
          };
        }
      }

      if (!changed && state.activeAppId === null) {
        return state;
      }

      return {
        activeAppId: null,
        windows: nextWindows,
      };
    }),

  toggleDockApp: (id) => {
    const state = get();
    const existing = state.windows[id];
    if (!existing) {
      state.openApp(id);
      return;
    }
    if (existing.isMinimized) {
      state.restoreWindow(id);
      return;
    }
    if (state.activeAppId === id) {
      state.minimizeWindow(id);
      return;
    }
    state.focusWindow(id);
  },

  setActiveApp: (id) => {
    if (id === null) {
      get().minimizeAllWindows();
      return;
    }
    get().openApp(id);
  },

  setWorkspaceSize: (size) =>
    set((state) => {
      if (
        state.workspaceSize &&
        state.workspaceSize.width === size.width &&
        state.workspaceSize.height === size.height
      ) {
        return state;
      }

      const nextWindows: Partial<Record<DesktopAppId, DesktopWindowState>> = {};
      for (const appId of state.openAppIds) {
        const win = state.windows[appId];
        if (!win) {
          continue;
        }
        const app = getDesktopAppMeta(appId);
        nextWindows[appId] = {
          ...win,
          bounds: clampWindowBounds(win.bounds, size, app.minSize),
        };
      }

      return {
        workspaceSize: size,
        windows: nextWindows,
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
