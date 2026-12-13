import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as { React?: typeof React }).React = React;
import { getDesktopAppMeta } from './appMetadata.ts';
import { ApplicationWindowSurface } from './components/ApplicationWindowSurface.tsx';
import { DesktopDock } from './components/DesktopDock.tsx';
import { DesktopShortcuts } from './components/DesktopShortcuts.tsx';
import { DesktopTopBar } from './components/DesktopTopBar.tsx';
import { DesktopEmptyWorkspace, DesktopShell } from './DesktopShell.tsx';
import {
  createPointerCaptureController,
  isInteractiveTitleBarTarget,
  type PointerCaptureTarget,
  type PointerEventLike,
} from './pointerCaptureSession.ts';
import {
  createDesktopStore,
  selectActiveAppId,
  selectWindowByAppId,
} from './store.ts';
import type { DesktopAppDefinition, ResizeDirection } from './types.ts';
import { computeResizedWindowBounds } from './windowGeometry.ts';

class MockPointerTarget implements PointerCaptureTarget {
  private listeners = new Map<string, Set<(event: PointerEventLike) => void>>();
  private capturedPointers = new Set<number>();

  public setCaptureCalls: number[] = [];
  public releaseCaptureCalls: number[] = [];

  addEventListener(type: string, listener: (event: PointerEventLike) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: PointerEventLike) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  setPointerCapture(pointerId: number): void {
    this.setCaptureCalls.push(pointerId);
    this.capturedPointers.add(pointerId);
  }

  releasePointerCapture(pointerId: number): void {
    this.releaseCaptureCalls.push(pointerId);
    this.capturedPointers.delete(pointerId);
  }

  hasPointerCapture(pointerId: number): boolean {
    return this.capturedPointers.has(pointerId);
  }

  dispatch(type: string, event: PointerEventLike): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener(event);
    }
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

describe('M1-002 Central Window Manager Store', () => {
  it('1. creates initial window with distinct stable windowId and enforces single-window-per-app', () => {
    const store = createDesktopStore('light');
    const state = store.getState();

    assert.equal(state.windowOrder.length, 1);
    const initialId = state.windowOrder[0];
    const initialWin = state.windows[initialId];

    assert.ok(initialWin);
    assert.equal(initialWin.windowId, initialId);
    assert.equal(initialWin.appId, 'system-status');
    assert.notEqual(initialWin.windowId, initialWin.appId);
    assert.equal(initialWin.state, 'normal');
    assert.equal(state.activeWindowId, initialId);
    assert.equal(selectActiveAppId(state), 'system-status');

    store.getState().openApp('settings');
    const afterSettings = store.getState();
    assert.equal(afterSettings.windowOrder.length, 2);

    const settingsWin = selectWindowByAppId(afterSettings, 'settings');
    assert.ok(settingsWin);
    assert.notEqual(settingsWin.windowId, initialId);
    assert.equal(afterSettings.activeWindowId, settingsWin.windowId);
    assert.ok(settingsWin.zIndex > initialWin.zIndex);
  });

  it('2. opening an already-open app focuses/restores existing window without creating a duplicate', () => {
    const store = createDesktopStore('light');
    const systemId = store.getState().windowOrder[0];

    store.getState().openApp('settings');
    const settingsId = selectWindowByAppId(store.getState(), 'settings')!.windowId;

    store.getState().openApp('system-status');
    const nextState = store.getState();
    assert.equal(nextState.windowOrder.length, 2);
    assert.equal(nextState.activeWindowId, systemId);
    assert.ok(nextState.windows[systemId].zIndex > nextState.windows[settingsId].zIndex);
  });

  it('3. focusWindow updates activeWindowId and brings target window to front', () => {
    const store = createDesktopStore('light');
    const systemId = store.getState().windowOrder[0];
    store.getState().openApp('settings');
    const settingsId = selectWindowByAppId(store.getState(), 'settings')!.windowId;

    assert.equal(store.getState().activeWindowId, settingsId);

    store.getState().focusWindow(systemId);
    const focused = store.getState();
    assert.equal(focused.activeWindowId, systemId);
    assert.ok(focused.windows[systemId].zIndex > focused.windows[settingsId].zIndex);
  });

  it('4. minimize and restore work for normal windows and preserve maximized presentation state', () => {
    const store = createDesktopStore('light');
    store.getState().setWorkspaceSize({ width: 1200, height: 800 });
    const systemId = store.getState().windowOrder[0];
    store.getState().openApp('settings');
    const settingsId = selectWindowByAppId(store.getState(), 'settings')!.windowId;

    // Minimize active settings window -> falls back to system-status
    store.getState().minimizeWindow(settingsId);
    let state = store.getState();
    assert.equal(state.windows[settingsId].state, 'minimized');
    assert.equal(state.windows[settingsId].restoreState, 'normal');
    assert.equal(state.activeWindowId, systemId);

    // Restore from dock -> returns to normal and becomes active
    store.getState().toggleDockApp('settings');
    state = store.getState();
    assert.equal(state.windows[settingsId].state, 'normal');
    assert.equal(state.windows[settingsId].restoreState, undefined);
    assert.equal(state.activeWindowId, settingsId);

    // Maximize -> minimize -> restore should return to maximized with restoreGeometry intact
    const preMaxBounds = { ...state.windows[settingsId].bounds };
    store.getState().maximizeWindow(settingsId);
    store.getState().minimizeWindow(settingsId);
    state = store.getState();
    assert.equal(state.windows[settingsId].state, 'minimized');
    assert.equal(state.windows[settingsId].restoreState, 'maximized');
    assert.deepEqual(state.windows[settingsId].restoreGeometry, preMaxBounds);

    store.getState().restoreWindow(settingsId);
    state = store.getState();
    assert.equal(state.windows[settingsId].state, 'maximized');
    assert.deepEqual(state.windows[settingsId].restoreGeometry, preMaxBounds);

    // Restoring a maximized window returns to pre-maximize geometry
    store.getState().restoreWindow(settingsId);
    state = store.getState();
    assert.equal(state.windows[settingsId].state, 'normal');
    assert.equal(state.windows[settingsId].restoreGeometry, undefined);
    assert.deepEqual(state.windows[settingsId].bounds, preMaxBounds);
  });

  it('5. repeated maximize/restore cycles preserve restoreGeometry and never corrupt normal geometry', () => {
    const store = createDesktopStore('light');
    store.getState().setWorkspaceSize({ width: 1280, height: 820 });
    const systemId = store.getState().windowOrder[0];

    store.getState().moveWindow(systemId, 110, 84);
    store.getState().resizeWindow(systemId, { x: 110, y: 84, width: 640, height: 420 });
    const saved = { ...store.getState().windows[systemId].bounds };

    store.getState().maximizeWindow(systemId);
    assert.equal(store.getState().windows[systemId].state, 'maximized');
    assert.deepEqual(store.getState().windows[systemId].restoreGeometry, saved);
    assert.deepEqual(store.getState().windows[systemId].bounds, {
      x: 0,
      y: 0,
      width: 1280,
      height: 820,
    });

    // Repeat maximize call must not overwrite restoreGeometry with maximized bounds
    store.getState().maximizeWindow(systemId);
    assert.deepEqual(store.getState().windows[systemId].restoreGeometry, saved);

    store.getState().toggleMaximizeWindow(systemId);
    assert.equal(store.getState().windows[systemId].state, 'normal');
    assert.deepEqual(store.getState().windows[systemId].bounds, saved);
    assert.equal(store.getState().windows[systemId].restoreGeometry, undefined);

    store.getState().toggleMaximizeWindow(systemId);
    store.getState().toggleMaximizeWindow(systemId);
    assert.deepEqual(store.getState().windows[systemId].bounds, saved);
  });

  it('6. closing a window removes it, selects topmost visible window (or null), and reopening allocates new windowId', () => {
    const store = createDesktopStore('light');
    const systemId = store.getState().windowOrder[0];
    store.getState().openApp('settings');
    const settingsId = selectWindowByAppId(store.getState(), 'settings')!.windowId;

    store.getState().closeWindow(settingsId);
    let state = store.getState();
    assert.equal(state.windows[settingsId], undefined);
    assert.deepEqual(state.windowOrder, [systemId]);
    assert.equal(state.activeWindowId, systemId);

    store.getState().closeWindow(systemId);
    state = store.getState();
    assert.deepEqual(state.windowOrder, []);
    assert.equal(state.activeWindowId, null);
    assert.equal(selectActiveAppId(state), null);

    store.getState().openApp('system-status');
    const reopenedId = store.getState().windowOrder[0];
    assert.notEqual(reopenedId, systemId);
  });

  it('7. moveWindow clamps to workspace bounds and ignores maximized/minimized windows', () => {
    const store = createDesktopStore('light');
    store.getState().setWorkspaceSize({ width: 1000, height: 700 });
    const systemId = store.getState().windowOrder[0];
    const width = store.getState().windows[systemId].bounds.width;
    const height = store.getState().windows[systemId].bounds.height;

    store.getState().moveWindow(systemId, -120, -40);
    assert.equal(store.getState().windows[systemId].bounds.x, 0);
    assert.equal(store.getState().windows[systemId].bounds.y, 0);

    store.getState().moveWindow(systemId, 9999, 9999);
    assert.equal(store.getState().windows[systemId].bounds.x, 1000 - width);
    assert.equal(store.getState().windows[systemId].bounds.y, 700 - height);

    store.getState().maximizeWindow(systemId);
    const maxBounds = { ...store.getState().windows[systemId].bounds };
    store.getState().moveWindow(systemId, 50, 50);
    assert.deepEqual(store.getState().windows[systemId].bounds, maxBounds);

    assert.equal(
      isInteractiveTitleBarTarget({ closest: (selector: string) => (selector === 'button' ? {} : null) } as unknown as EventTarget),
      true,
    );
    assert.equal(
      isInteractiveTitleBarTarget({ closest: () => null } as unknown as EventTarget),
      false,
    );
  });

  it('8. computeResizedWindowBounds supports all 8 directions, opposite-edge anchoring, and minSize clamping', () => {
    const workspace = { width: 1000, height: 800 };
    const constraints = { minWidth: 420, minHeight: 320 };
    const start = { x: 200, y: 150, width: 500, height: 400 };
    const directions: ResizeDirection[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

    for (const dir of directions) {
      const resized = computeResizedWindowBounds(start, dir, 40, 30, workspace, constraints);
      assert.ok(resized.width >= constraints.minWidth);
      assert.ok(resized.height >= constraints.minHeight);
      assert.ok(resized.x >= 0 && resized.y >= 0);
      assert.ok(resized.x + resized.width <= workspace.width);
      assert.ok(resized.y + resized.height <= workspace.height);
    }

    // West & North shrink beyond minSize must anchor right and bottom edges
    const clampedNw = computeResizedWindowBounds(
      start,
      'nw',
      300,
      300,
      workspace,
      constraints,
    );
    assert.equal(clampedNw.width, constraints.minWidth);
    assert.equal(clampedNw.height, constraints.minHeight);
    assert.equal(clampedNw.x + clampedNw.width, start.x + start.width);
    assert.equal(clampedNw.y + clampedNw.height, start.y + start.height);

    // West & North grow past workspace origin must clamp at 0 without shifting right/bottom edge
    const clampedOriginNw = computeResizedWindowBounds(
      start,
      'nw',
      -500,
      -500,
      workspace,
      constraints,
    );
    assert.equal(clampedOriginNw.x, 0);
    assert.equal(clampedOriginNw.y, 0);
    assert.equal(clampedOriginNw.width, start.x + start.width);
    assert.equal(clampedOriginNw.height, start.y + start.height);
  });

  it('13. setWorkspaceSize clamps normal bounds and restoreGeometry on maximized/minimized windows', () => {
    const store = createDesktopStore('light');
    store.getState().setWorkspaceSize({ width: 1200, height: 800 });
    const systemId = store.getState().windowOrder[0];

    store.getState().moveWindow(systemId, 360, 220);
    store.getState().maximizeWindow(systemId);
    assert.equal(store.getState().windows[systemId].restoreGeometry?.x, 360);

    // Shrink workspace so prior restoreGeometry would exceed new workspace bounds
    store.getState().setWorkspaceSize({ width: 900, height: 600 });
    const shrunk = store.getState().windows[systemId];
    assert.deepEqual(shrunk.bounds, { x: 0, y: 0, width: 900, height: 600 });
    assert.ok(
      (shrunk.restoreGeometry!.x + shrunk.restoreGeometry!.width) <= 900,
    );
    assert.ok(
      (shrunk.restoreGeometry!.y + shrunk.restoreGeometry!.height) <= 600,
    );

    store.getState().restoreWindow(systemId);
    const restored = store.getState().windows[systemId];
    assert.equal(restored.state, 'normal');
    assert.equal(restored.restoreGeometry, undefined);
    assert.ok(restored.bounds.x + restored.bounds.width <= 900);
    assert.ok(restored.bounds.y + restored.bounds.height <= 600);
  });
});

describe('M1-002 Pointer Capture Session Controller', () => {
  it('9. captures active pointerId and ignores move/up events from mismatched pointerIds', () => {
    const target = new MockPointerTarget();
    const controller = createPointerCaptureController();
    const moves: Array<{ x: number; y: number }> = [];

    controller.start(target, 11, (e) => moves.push({ x: e.clientX, y: e.clientY }));
    assert.deepEqual(target.setCaptureCalls, [11]);
    assert.equal(controller.getActivePointerId(), 11);

    // Wrong pointerId is ignored
    target.dispatch('pointermove', { pointerId: 99, clientX: 500, clientY: 500 });
    target.dispatch('pointerup', { pointerId: 99, clientX: 500, clientY: 500 });
    assert.equal(moves.length, 0);
    assert.equal(controller.getActivePointerId(), 11);

    // Active pointerId moves and completes on pointerup
    target.dispatch('pointermove', { pointerId: 11, clientX: 120, clientY: 80 });
    assert.deepEqual(moves, [{ x: 120, y: 80 }]);

    target.dispatch('pointerup', { pointerId: 11, clientX: 120, clientY: 80 });
    assert.equal(controller.getActivePointerId(), null);
    assert.deepEqual(target.releaseCaptureCalls, [11]);
    assert.equal(target.listenerCount('pointermove'), 0);
    assert.equal(target.listenerCount('pointerup'), 0);
    assert.equal(target.listenerCount('pointercancel'), 0);
    assert.equal(target.listenerCount('lostpointercapture'), 0);
  });

  it('10. terminates safely on pointercancel and lostpointercapture', () => {
    const target = new MockPointerTarget();
    const controller = createPointerCaptureController();

    controller.start(target, 7, () => {});
    target.dispatch('pointercancel', { pointerId: 7, clientX: 0, clientY: 0 });
    assert.equal(controller.getActivePointerId(), null);
    assert.deepEqual(target.releaseCaptureCalls, [7]);
    assert.equal(target.listenerCount('pointermove'), 0);

    controller.start(target, 8, () => {});
    target.dispatch('lostpointercapture', { pointerId: 8, clientX: 0, clientY: 0 });
    assert.equal(controller.getActivePointerId(), null);
    assert.deepEqual(target.releaseCaptureCalls, [7, 8]);
    assert.equal(target.listenerCount('lostpointercapture'), 0);
  });

  it('11. cleans up idempotently on explicit end (unmount / close / minimize / maximize)', () => {
    const target = new MockPointerTarget();
    const controller = createPointerCaptureController();

    controller.start(target, 21, () => {});
    controller.end();
    controller.end();

    assert.equal(controller.getActivePointerId(), null);
    assert.deepEqual(target.releaseCaptureCalls, [21]);
    assert.equal(target.listenerCount('pointermove'), 0);
  });
});

describe('M1-002 ApplicationWindowSurface Viewport & Resize Handle Rendering', () => {
  const meta = getDesktopAppMeta('system-status');
  const appDef: DesktopAppDefinition = {
    ...meta,
    component: () => createElement('div', null, 'System Status Body'),
  };
  const noop = () => {};

  it('12. renders 8 resize handles on desktop normal window, 0 on maximized, and 0 on mobile full-screen', () => {
    const normalHtml = renderToStaticMarkup(
      createElement(ApplicationWindowSurface, {
        app: appDef,
        windowState: {
          windowId: 'win-system-status-1',
          appId: 'system-status',
          state: 'normal',
          zIndex: 10,
          bounds: { x: 24, y: 20, width: 820, height: 540 },
        },
        isActive: true,
        isDesktopViewport: true,
        workspaceSize: { width: 1200, height: 800 },
        onFocus: noop,
        onMinimize: noop,
        onToggleMaximize: noop,
        onClose: noop,
        onMove: noop,
        onResize: noop,
        children: createElement('div', null, 'Body'),
      }),
    );

    const resizeMatches = normalHtml.match(/data-resize-direction="/g) ?? [];
    assert.equal(resizeMatches.length, 8);
    assert.ok(normalHtml.includes('data-window-id="win-system-status-1"'));
    assert.ok(normalHtml.includes('left:24px'));

    const maxHtml = renderToStaticMarkup(
      createElement(ApplicationWindowSurface, {
        app: appDef,
        windowState: {
          windowId: 'win-system-status-1',
          appId: 'system-status',
          state: 'maximized',
          restoreGeometry: { x: 24, y: 20, width: 820, height: 540 },
          zIndex: 11,
          bounds: { x: 0, y: 0, width: 1200, height: 800 },
        },
        isActive: true,
        isDesktopViewport: true,
        workspaceSize: { width: 1200, height: 800 },
        onFocus: noop,
        onMinimize: noop,
        onToggleMaximize: noop,
        onClose: noop,
        onMove: noop,
        onResize: noop,
        children: createElement('div', null, 'Body'),
      }),
    );
    assert.equal((maxHtml.match(/data-resize-direction="/g) ?? []).length, 0);
    assert.ok(maxHtml.includes('inset-0'));

    const mobileHtml = renderToStaticMarkup(
      createElement(ApplicationWindowSurface, {
        app: appDef,
        windowState: {
          windowId: 'win-system-status-1',
          appId: 'system-status',
          state: 'normal',
          zIndex: 10,
          bounds: { x: 24, y: 20, width: 820, height: 540 },
        },
        isActive: true,
        isDesktopViewport: false,
        workspaceSize: null,
        onFocus: noop,
        onMinimize: noop,
        onToggleMaximize: noop,
        onClose: noop,
        onMove: noop,
        onResize: noop,
        children: createElement('div', null, 'Body'),
      }),
    );
    assert.equal((mobileHtml.match(/data-resize-direction="/g) ?? []).length, 0);
    assert.ok(!mobileHtml.includes('left:24px'));
    assert.ok(mobileHtml.includes('h-full w-full'));
  });
});

describe('M1-003 Desktop Workspace UX Integration & Accessibility', () => {
  const noop = () => {};

  it('14. renders consistent active, open, minimized, and closed states with ARIA parity in Dock and Shortcuts', () => {
    const store = createDesktopStore('light');
    const systemId = store.getState().windowOrder[0];

    // System Status active, Settings closed
    let state = store.getState();
    const dockInitial = renderToStaticMarkup(
      createElement(DesktopDock, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onSelectApp: noop,
      }),
    );
    assert.ok(dockInitial.includes('System Status</span><span class="sr-only"> (active)</span>'));
    assert.ok(dockInitial.includes('Settings</span><span class="sr-only"> (closed)</span>'));
    assert.ok(dockInitial.includes('aria-current="page"'));
    assert.ok(dockInitial.includes('aria-pressed="true"'));

    const shortcutsInitial = renderToStaticMarkup(
      createElement(DesktopShortcuts, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onOpenApp: noop,
      }),
    );
    assert.ok(shortcutsInitial.includes('>Active<'));
    assert.ok(shortcutsInitial.includes(' (closed)</span>'));

    // Open Settings and minimize System Status -> Settings active, System Status minimized
    store.getState().openApp('settings');
    store.getState().minimizeWindow(systemId);
    state = store.getState();

    const dockMixed = renderToStaticMarkup(
      createElement(DesktopDock, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onSelectApp: noop,
      }),
    );
    assert.ok(dockMixed.includes('System Status</span><span class="sr-only"> (minimized)</span>'));
    assert.ok(dockMixed.includes('Settings</span><span class="sr-only"> (active)</span>'));

    const shortcutsMixed = renderToStaticMarkup(
      createElement(DesktopShortcuts, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onOpenApp: noop,
      }),
    );
    assert.ok(shortcutsMixed.includes('>Minimized<'));
    assert.ok(shortcutsMixed.includes('>Active<'));
  });

  it('15. Dock supports narrow viewport horizontal scrolling and RTL-safe alignment without label compression', () => {
    const store = createDesktopStore('light');
    const state = store.getState();

    const dockHtml = renderToStaticMarkup(
      createElement(DesktopDock, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onSelectApp: noop,
      }),
    );

    assert.ok(dockHtml.includes('overflow-x-auto overscroll-x-contain'));
    assert.ok(dockHtml.includes('w-max min-w-full'));
    assert.ok(dockHtml.includes('whitespace-nowrap shrink-0'));
    assert.ok(dockHtml.includes('inset-x-0 mx-auto'));
    assert.ok(dockHtml.includes('aria-label="Application dock"'));
  });

  it('16. TopBar handles visible, all-minimized (narrow-safe Resume CTA), and empty states with RTL-safe grid', () => {
    const store = createDesktopStore('light');

    // Visible active window
    let state = store.getState();
    const activeTopBar = renderToStaticMarkup(
      createElement(DesktopTopBar, {
        activeWindowId: state.activeWindowId,
        windowOrder: state.windowOrder,
        windows: state.windows,
        theme: state.theme,
        onChangeTheme: noop,
        onShowDesktop: noop,
        onSelectApp: noop,
      }),
    );
    assert.ok(activeTopBar.includes('md:grid md:grid-cols-[1fr_auto_1fr]'));
    assert.ok(activeTopBar.includes('justify-self-start'));
    assert.ok(activeTopBar.includes('justify-self-end'));
    assert.ok(activeTopBar.includes('>System Status<'));
    assert.ok(activeTopBar.includes('>Apps<'));
    assert.ok(activeTopBar.includes('>Desktop<'));

    // Minimize all -> Return to / Resume button + Desktop Workspace center label
    store.getState().minimizeAllWindows();
    state = store.getState();
    const minimizedTopBar = renderToStaticMarkup(
      createElement(DesktopTopBar, {
        activeWindowId: state.activeWindowId,
        windowOrder: state.windowOrder,
        windows: state.windows,
        theme: state.theme,
        onChangeTheme: noop,
        onShowDesktop: noop,
        onSelectApp: noop,
      }),
    );
    assert.ok(minimizedTopBar.includes('>Desktop Workspace<'));
    assert.ok(minimizedTopBar.includes('aria-label="Return to System Status"'));
    assert.ok(minimizedTopBar.includes('>Resume<'));
    assert.ok(minimizedTopBar.includes('>Return to System Status<'));

    // Close all -> Workspace Ready
    store.getState().closeApp('system-status');
    state = store.getState();
    const emptyTopBar = renderToStaticMarkup(
      createElement(DesktopTopBar, {
        activeWindowId: state.activeWindowId,
        windowOrder: state.windowOrder,
        windows: state.windows,
        theme: state.theme,
        onChangeTheme: noop,
        onShowDesktop: noop,
        onSelectApp: noop,
      }),
    );
    assert.ok(emptyTopBar.includes('>Workspace Ready<'));
  });

  it('17. Mobile switching and launcher return preserve background windows and DesktopShell renders both semantic landmarks', () => {
    const store = createDesktopStore('light');
    store.getState().setWorkspaceSize({ width: 1100, height: 760 });
    const systemId = store.getState().windowOrder[0];

    store.getState().maximizeWindow(systemId);
    const savedRestore = { ...store.getState().windows[systemId].restoreGeometry! };

    // Switch to Settings (mobile dock tap / launcher tap)
    store.getState().toggleDockApp('settings');
    const settingsId = selectWindowByAppId(store.getState(), 'settings')!.windowId;
    assert.equal(store.getState().activeWindowId, settingsId);

    // Return to mobile launcher via Show Desktop (minimizeAllWindows)
    store.getState().minimizeAllWindows();
    assert.equal(store.getState().activeWindowId, null);
    assert.equal(store.getState().windows[systemId].state, 'minimized');
    assert.equal(store.getState().windows[systemId].restoreState, 'maximized');
    assert.deepEqual(store.getState().windows[systemId].restoreGeometry, savedRestore);

    // Transition back to desktop viewport with narrower width -> state preserved and restoreGeometry clamped
    store.getState().setWorkspaceSize({ width: 840, height: 640 });
    store.getState().restoreWindow(systemId);
    assert.equal(store.getState().windows[systemId].state, 'maximized');
    assert.deepEqual(store.getState().windows[systemId].bounds, {
      x: 0,
      y: 0,
      width: 840,
      height: 640,
    });
    assert.ok(
      store.getState().windows[systemId].restoreGeometry!.x +
        store.getState().windows[systemId].restoreGeometry!.width <=
        840,
    );

    const shellHtml = renderToStaticMarkup(createElement(DesktopShell));
    assert.ok(shellHtml.includes('<header'));
    assert.ok(shellHtml.includes('<main'));
    assert.ok(!shellHtml.includes('aria-label="Desktop shortcuts"'));
    assert.ok(!shellHtml.includes('<aside'));
    assert.ok(shellHtml.includes('<footer'));
    assert.ok(shellHtml.includes('aria-label="Application dock"'));
    assert.ok(shellHtml.includes('Runtime &amp; Database Readiness'));
  });
});

describe('M1-004 Full-Width Desktop Workspace & Dock Navigation Simplification', () => {
  const noop = () => {};

  it('18. removes desktop Shortcuts sidebar and max-w-7xl constraints so workspace, TopBar, and Dock span full width', () => {
    const shellHtml = renderToStaticMarkup(createElement(DesktopShell));
    assert.ok(!shellHtml.includes('aria-label="Desktop shortcuts"'));
    assert.ok(!shellHtml.includes('<aside'));
    assert.ok(!shellHtml.includes('>Shortcuts<'));
    assert.ok(!shellHtml.includes('max-w-7xl'));
    assert.ok(shellHtml.includes('flex h-dvh w-full flex-col overflow-hidden'));
    assert.ok(shellHtml.includes('relative flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden'));
  });

  it('19. Dock acts as single persistent desktop launcher to open, focus, minimize, and restore apps', () => {
    const store = createDesktopStore('light');
    const systemId = store.getState().windowOrder[0];

    // Closed app -> open via Dock
    store.getState().toggleDockApp('settings');
    const settingsWin = selectWindowByAppId(store.getState(), 'settings');
    assert.ok(settingsWin);
    assert.equal(store.getState().activeWindowId, settingsWin.windowId);

    // Background open app -> focus via Dock
    store.getState().toggleDockApp('system-status');
    assert.equal(store.getState().activeWindowId, systemId);

    // Active app -> minimize via Dock
    store.getState().toggleDockApp('system-status');
    assert.equal(store.getState().windows[systemId].state, 'minimized');
    assert.equal(store.getState().activeWindowId, settingsWin.windowId);

    // Minimized app -> restore via Dock
    store.getState().toggleDockApp('system-status');
    assert.equal(store.getState().windows[systemId].state, 'normal');
    assert.equal(store.getState().activeWindowId, systemId);
  });

  it('20. empty workspace avoids duplicate launch buttons and preserves mobile launcher', () => {
    const emptyClosedHtml = renderToStaticMarkup(
      createElement(DesktopEmptyWorkspace, { hasOpenWindows: false }),
    );
    assert.ok(!emptyClosedHtml.includes('<button'));
    assert.ok(!emptyClosedHtml.includes('Open System Status'));
    assert.ok(!emptyClosedHtml.includes('Open Settings'));
    assert.ok(emptyClosedHtml.includes('Launch an application from the Dock below.'));

    const emptyMinimizedHtml = renderToStaticMarkup(
      createElement(DesktopEmptyWorkspace, { hasOpenWindows: true }),
    );
    assert.ok(!emptyMinimizedHtml.includes('<button'));
    assert.ok(!emptyMinimizedHtml.includes('Restore System Status'));
    assert.ok(emptyMinimizedHtml.includes('Select an application in the Dock below to restore its window'));

    // Mobile launcher remains functional and renders full app cards
    const store = createDesktopStore('light');
    store.getState().minimizeAllWindows();
    const state = store.getState();
    const mobileLauncherHtml = renderToStaticMarkup(
      createElement(DesktopShortcuts, {
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        onOpenApp: noop,
      }),
    );
    assert.ok(mobileLauncherHtml.includes('aria-label="Applications"'));
    assert.ok(mobileLauncherHtml.includes('>System Status<'));
    assert.ok(mobileLauncherHtml.includes('>Settings<'));
    assert.ok(mobileLauncherHtml.includes('>Minimized<'));
  });
});
