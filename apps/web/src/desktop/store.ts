import { create } from 'zustand';
import {
  applyThemeToDocument,
  resetThemeToSystemPreference,
  resolveInitialTheme,
  type ThemeMode,
} from '@ois/ui';
import {
  applyLocaleToDocument,
  resolveInitialLocale,
  type Locale,
} from '../i18n/index.ts';
import { getDesktopAppMeta } from './appMetadata.ts';
import type {
  DesktopAppId,
  DesktopWindowState,
  WindowBounds,
  WindowId,
  WindowSize,
} from './types.ts';
import {
  clampWindowBounds,
  clampWindowPosition,
  computeInitialWindowBounds,
} from './windowGeometry.ts';

const BASE_Z_INDEX = 10;

function createWindowIdGenerator() {
  let sequence = 0;
  return (appId: DesktopAppId): WindowId => {
    sequence += 1;
    return `win-${appId}-${sequence}`;
  };
}

function getHighestZIndex(windows: Record<WindowId, DesktopWindowState>): number {
  let maxZ = BASE_Z_INDEX - 1;
  for (const win of Object.values(windows)) {
    if (win.zIndex > maxZ) {
      maxZ = win.zIndex;
    }
  }
  return maxZ;
}

function findWindowByAppId(
  windows: Record<WindowId, DesktopWindowState>,
  appId: DesktopAppId,
): DesktopWindowState | undefined {
  for (const win of Object.values(windows)) {
    if (win.appId === appId) {
      return win;
    }
  }
  return undefined;
}

function findTopmostVisibleWindowId(
  windows: Record<WindowId, DesktopWindowState>,
): WindowId | null {
  let topWin: DesktopWindowState | null = null;
  for (const win of Object.values(windows)) {
    if (win.state !== 'minimized') {
      if (!topWin || win.zIndex > topWin.zIndex) {
        topWin = win;
      }
    }
  }
  return topWin ? topWin.windowId : null;
}

function restoreMinimizedWindowState(
  existing: DesktopWindowState,
  workspaceSize: WindowSize | null,
  nextZ: number,
): DesktopWindowState {
  const app = getDesktopAppMeta(existing.appId);
  const targetState = existing.restoreState === 'maximized' ? 'maximized' : 'normal';

  if (targetState === 'maximized') {
    const clampedRestoreGeometry = existing.restoreGeometry
      ? clampWindowBounds(existing.restoreGeometry, workspaceSize, app.minSize)
      : clampWindowBounds(existing.bounds, workspaceSize, app.minSize);

    const maximizedBounds =
      workspaceSize && workspaceSize.width > 0 && workspaceSize.height > 0
        ? {
            x: 0,
            y: 0,
            width: workspaceSize.width,
            height: workspaceSize.height,
          }
        : existing.bounds;

    return {
      ...existing,
      state: 'maximized',
      restoreState: undefined,
      restoreGeometry: clampedRestoreGeometry,
      zIndex: nextZ,
      bounds: maximizedBounds,
    };
  }

  return {
    ...existing,
    state: 'normal',
    restoreState: undefined,
    restoreGeometry: undefined,
    zIndex: nextZ,
    bounds: clampWindowBounds(existing.bounds, workspaceSize, app.minSize),
  };
}

export interface DesktopState {
  windowOrder: WindowId[];
  activeWindowId: WindowId | null;
  windows: Record<WindowId, DesktopWindowState>;
  workspaceSize: WindowSize | null;
  theme: ThemeMode;
  locale: Locale;

  openApp: (appId: DesktopAppId) => void;
  closeWindow: (windowId: WindowId) => void;
  closeApp: (appId: DesktopAppId) => void;
  focusWindow: (windowId: WindowId) => void;
  minimizeWindow: (windowId: WindowId) => void;
  restoreWindow: (windowId: WindowId) => void;
  maximizeWindow: (windowId: WindowId) => void;
  toggleMaximizeWindow: (windowId: WindowId) => void;
  moveWindow: (windowId: WindowId, x: number, y: number) => void;
  resizeWindow: (windowId: WindowId, bounds: WindowBounds) => void;
  minimizeAllWindows: () => void;
  toggleDockApp: (appId: DesktopAppId) => void;
  setWorkspaceSize: (size: WindowSize) => void;
  setTheme: (theme: ThemeMode) => void;
  resetThemeToSystem: () => void;
  setLocale: (locale: Locale) => void;
}

export function selectWindowByAppId(
  state: Pick<DesktopState, 'windows'>,
  appId: DesktopAppId,
): DesktopWindowState | undefined {
  return findWindowByAppId(state.windows, appId);
}

export function selectActiveAppId(
  state: Pick<DesktopState, 'windows' | 'activeWindowId'>,
): DesktopAppId | null {
  if (!state.activeWindowId) {
    return null;
  }
  const activeWin = state.windows[state.activeWindowId];
  if (!activeWin || activeWin.state === 'minimized') {
    return null;
  }
  return activeWin.appId;
}

export function createDesktopStore(
  initialTheme: ThemeMode = resolveInitialTheme(),
  initialLocale: Locale = resolveInitialLocale(),
) {
  const generateWindowId = createWindowIdGenerator();
  const initialApp = getDesktopAppMeta('system-status');
  const initialWindowId = generateWindowId('system-status');

  const initialWindows: Record<WindowId, DesktopWindowState> = {
    [initialWindowId]: {
      windowId: initialWindowId,
      appId: 'system-status',
      state: 'normal',
      zIndex: BASE_Z_INDEX,
      bounds: computeInitialWindowBounds(initialApp, 0, null),
    },
  };

  return create<DesktopState>()((set, get) => ({
    windowOrder: [initialWindowId],
    activeWindowId: initialWindowId,
    windows: initialWindows,
    workspaceSize: null,
    theme: initialTheme,
    locale: initialLocale,

    openApp: (appId) =>
      set((state) => {
        const existing = findWindowByAppId(state.windows, appId);
        const highestZ = getHighestZIndex(state.windows);

        if (existing) {
          if (existing.state === 'minimized') {
            return {
              activeWindowId: existing.windowId,
              windows: {
                ...state.windows,
                [existing.windowId]: restoreMinimizedWindowState(
                  existing,
                  state.workspaceSize,
                  highestZ + 1,
                ),
              },
            };
          }

          const alreadyOnTop =
            state.activeWindowId === existing.windowId && existing.zIndex === highestZ;
          if (alreadyOnTop) {
            return state;
          }

          return {
            activeWindowId: existing.windowId,
            windows: {
              ...state.windows,
              [existing.windowId]: {
                ...existing,
                zIndex: existing.zIndex === highestZ ? highestZ : highestZ + 1,
              },
            },
          };
        }

        const app = getDesktopAppMeta(appId);
        const windowId = generateWindowId(appId);
        const bounds = computeInitialWindowBounds(
          app,
          state.windowOrder.length,
          state.workspaceSize,
        );

        return {
          windowOrder: [...state.windowOrder, windowId],
          activeWindowId: windowId,
          windows: {
            ...state.windows,
            [windowId]: {
              windowId,
              appId,
              state: 'normal',
              zIndex: highestZ + 1,
              bounds,
            },
          },
        };
      }),

    closeWindow: (windowId) =>
      set((state) => {
        if (!state.windows[windowId]) {
          return state;
        }

        const nextWindows = { ...state.windows };
        delete nextWindows[windowId];
        const windowOrder = state.windowOrder.filter((id) => id !== windowId);
        const activeWindowId =
          state.activeWindowId === windowId
            ? findTopmostVisibleWindowId(nextWindows)
            : state.activeWindowId;

        return {
          windowOrder,
          activeWindowId,
          windows: nextWindows,
        };
      }),

    closeApp: (appId) => {
      const existing = findWindowByAppId(get().windows, appId);
      if (existing) {
        get().closeWindow(existing.windowId);
      }
    },

    focusWindow: (windowId) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing) {
          return state;
        }

        const highestZ = getHighestZIndex(state.windows);

        if (existing.state === 'minimized') {
          return {
            activeWindowId: windowId,
            windows: {
              ...state.windows,
              [windowId]: restoreMinimizedWindowState(
                existing,
                state.workspaceSize,
                highestZ + 1,
              ),
            },
          };
        }

        const alreadyOnTop = state.activeWindowId === windowId && existing.zIndex === highestZ;
        if (alreadyOnTop) {
          return state;
        }

        return {
          activeWindowId: windowId,
          windows: {
            ...state.windows,
            [windowId]: {
              ...existing,
              zIndex: existing.zIndex === highestZ ? highestZ : highestZ + 1,
            },
          },
        };
      }),

    minimizeWindow: (windowId) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing || existing.state === 'minimized') {
          return state;
        }

        const nextWindows: Record<WindowId, DesktopWindowState> = {
          ...state.windows,
          [windowId]: {
            ...existing,
            state: 'minimized',
            restoreState: existing.state === 'maximized' ? 'maximized' : 'normal',
          },
        };

        const activeWindowId =
          state.activeWindowId === windowId
            ? findTopmostVisibleWindowId(nextWindows)
            : state.activeWindowId;

        return {
          activeWindowId,
          windows: nextWindows,
        };
      }),

    restoreWindow: (windowId) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing) {
          return state;
        }

        const nextZ = getHighestZIndex(state.windows) + 1;
        const app = getDesktopAppMeta(existing.appId);

        if (existing.state === 'minimized') {
          return {
            activeWindowId: windowId,
            windows: {
              ...state.windows,
              [windowId]: restoreMinimizedWindowState(existing, state.workspaceSize, nextZ),
            },
          };
        }

        if (existing.state === 'maximized') {
          const targetBounds = existing.restoreGeometry ?? existing.bounds;
          return {
            activeWindowId: windowId,
            windows: {
              ...state.windows,
              [windowId]: {
                ...existing,
                state: 'normal',
                restoreState: undefined,
                restoreGeometry: undefined,
                zIndex: nextZ,
                bounds: clampWindowBounds(targetBounds, state.workspaceSize, app.minSize),
              },
            },
          };
        }

        return {
          activeWindowId: windowId,
          windows: {
            ...state.windows,
            [windowId]: {
              ...existing,
              zIndex: nextZ,
              bounds: clampWindowBounds(existing.bounds, state.workspaceSize, app.minSize),
            },
          },
        };
      }),

    maximizeWindow: (windowId) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing) {
          return state;
        }

        const highestZ = getHighestZIndex(state.windows);
        if (existing.state === 'maximized') {
          if (state.activeWindowId === windowId && existing.zIndex === highestZ) {
            return state;
          }
          return {
            activeWindowId: windowId,
            windows: {
              ...state.windows,
              [windowId]: {
                ...existing,
                zIndex: existing.zIndex === highestZ ? highestZ : highestZ + 1,
              },
            },
          };
        }

        const app = getDesktopAppMeta(existing.appId);
        const savedRestoreGeometry =
          existing.state === 'minimized' && existing.restoreGeometry
            ? clampWindowBounds(existing.restoreGeometry, state.workspaceSize, app.minSize)
            : { ...existing.bounds };

        const maximizedBounds =
          state.workspaceSize &&
          state.workspaceSize.width > 0 &&
          state.workspaceSize.height > 0
            ? {
                x: 0,
                y: 0,
                width: state.workspaceSize.width,
                height: state.workspaceSize.height,
              }
            : existing.bounds;

        return {
          activeWindowId: windowId,
          windows: {
            ...state.windows,
            [windowId]: {
              ...existing,
              state: 'maximized',
              restoreState: undefined,
              restoreGeometry: savedRestoreGeometry,
              zIndex: highestZ + 1,
              bounds: maximizedBounds,
            },
          },
        };
      }),

    toggleMaximizeWindow: (windowId) => {
      const existing = get().windows[windowId];
      if (!existing) {
        return;
      }
      if (existing.state === 'maximized') {
        get().restoreWindow(windowId);
      } else {
        get().maximizeWindow(windowId);
      }
    },

    moveWindow: (windowId, x, y) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing || existing.state !== 'normal') {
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
            [windowId]: {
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

    resizeWindow: (windowId, bounds) =>
      set((state) => {
        const existing = state.windows[windowId];
        if (!existing || existing.state !== 'normal') {
          return state;
        }

        const app = getDesktopAppMeta(existing.appId);
        const nextBounds = clampWindowBounds(bounds, state.workspaceSize, app.minSize);

        return {
          windows: {
            ...state.windows,
            [windowId]: {
              ...existing,
              bounds: nextBounds,
            },
          },
        };
      }),

    minimizeAllWindows: () =>
      set((state) => {
        const nextWindows: Record<WindowId, DesktopWindowState> = {};
        let changed = false;

        for (const windowId of state.windowOrder) {
          const win = state.windows[windowId];
          if (!win) {
            continue;
          }
          if (win.state !== 'minimized') {
            changed = true;
            nextWindows[windowId] = {
              ...win,
              state: 'minimized',
              restoreState: win.state === 'maximized' ? 'maximized' : 'normal',
            };
          } else {
            nextWindows[windowId] = win;
          }
        }

        if (!changed && state.activeWindowId === null) {
          return state;
        }

        return {
          activeWindowId: null,
          windows: nextWindows,
        };
      }),

    toggleDockApp: (appId) => {
      const state = get();
      const existing = findWindowByAppId(state.windows, appId);
      if (!existing) {
        state.openApp(appId);
        return;
      }
      if (existing.state === 'minimized') {
        state.restoreWindow(existing.windowId);
        return;
      }
      if (state.activeWindowId === existing.windowId) {
        state.minimizeWindow(existing.windowId);
        return;
      }
      state.focusWindow(existing.windowId);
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

        const nextWindows: Record<WindowId, DesktopWindowState> = {};
        for (const windowId of state.windowOrder) {
          const win = state.windows[windowId];
          if (!win) {
            continue;
          }
          const app = getDesktopAppMeta(win.appId);
          const isEffectivelyMaximized =
            win.state === 'maximized' ||
            (win.state === 'minimized' && win.restoreState === 'maximized');

          if (isEffectivelyMaximized) {
            nextWindows[windowId] = {
              ...win,
              bounds:
                size.width > 0 && size.height > 0
                  ? { x: 0, y: 0, width: size.width, height: size.height }
                  : win.bounds,
              restoreGeometry: win.restoreGeometry
                ? clampWindowBounds(win.restoreGeometry, size, app.minSize)
                : undefined,
            };
          } else {
            nextWindows[windowId] = {
              ...win,
              bounds: clampWindowBounds(win.bounds, size, app.minSize),
            };
          }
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

    setLocale: (locale) => {
      applyLocaleToDocument(locale);
      set({ locale });
    },
  }));
}

export const useDesktopStore = createDesktopStore();
