import { useEffect, useRef, useState } from 'react';
import { applyThemeToDocument } from '@ois/ui';
import { applyLocaleToDocument, useTranslation } from '../i18n/index.ts';
import { ApplicationWindowSurface } from './components/ApplicationWindowSurface.tsx';
import { DesktopDock } from './components/DesktopDock.tsx';
import { DesktopShortcuts } from './components/DesktopShortcuts.tsx';
import { DesktopTopBar } from './components/DesktopTopBar.tsx';
import { getDesktopApp } from './registry.ts';
import { useDesktopStore } from './store.ts';
import type { DesktopWindowState } from './types.ts';

function useDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return true;
    }
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleChange = () => setIsDesktop(mediaQuery.matches);
    handleChange();

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

export function DesktopEmptyWorkspace({ hasOpenWindows }: { hasOpenWindows: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="hidden md:flex h-full w-full items-center justify-center overflow-y-auto p-6">
      <div className="w-full max-w-md rounded-lg border border-ois-border bg-ois-surface p-8 text-center">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight text-ois-text text-balance">
            {t('desktop.emptyTitle')}
          </h1>
          <p className="text-sm leading-relaxed text-ois-text-muted">
            {hasOpenWindows ? t('desktop.emptyAllMinimized') : t('desktop.emptyNoApps')}
          </p>
        </div>
      </div>
    </div>
  );
}

export function DesktopShell() {
  const windowOrder = useDesktopStore((state) => state.windowOrder);
  const activeWindowId = useDesktopStore((state) => state.activeWindowId);
  const windows = useDesktopStore((state) => state.windows);
  const workspaceSize = useDesktopStore((state) => state.workspaceSize);
  const theme = useDesktopStore((state) => state.theme);
  const { locale, dir } = useTranslation();

  const openApp = useDesktopStore((state) => state.openApp);
  const closeWindow = useDesktopStore((state) => state.closeWindow);
  const focusWindow = useDesktopStore((state) => state.focusWindow);
  const minimizeWindow = useDesktopStore((state) => state.minimizeWindow);
  const toggleMaximizeWindow = useDesktopStore((state) => state.toggleMaximizeWindow);
  const moveWindow = useDesktopStore((state) => state.moveWindow);
  const resizeWindow = useDesktopStore((state) => state.resizeWindow);
  const minimizeAllWindows = useDesktopStore((state) => state.minimizeAllWindows);
  const toggleDockApp = useDesktopStore((state) => state.toggleDockApp);
  const setWorkspaceSize = useDesktopStore((state) => state.setWorkspaceSize);
  const setTheme = useDesktopStore((state) => state.setTheme);

  const isDesktopViewport = useDesktopViewport();
  const stageRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme, { persist: false });
  }, [theme]);

  useEffect(() => {
    applyLocaleToDocument(locale, { persist: false });
  }, [locale]);

  useEffect(() => {
    if (!isDesktopViewport) {
      return;
    }

    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const measure = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setWorkspaceSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(() => measure());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [isDesktopViewport, setWorkspaceSize]);

  const openWindows: DesktopWindowState[] = windowOrder
    .map((windowId) => windows[windowId])
    .filter((win): win is DesktopWindowState => Boolean(win));

  const hasVisibleWindowOnDesktop = openWindows.some(
    (win) => win.state !== 'minimized',
  );

  const activeWindow = activeWindowId ? windows[activeWindowId] : undefined;
  const hasVisibleMobileApp = Boolean(activeWindow && activeWindow.state !== 'minimized');

  return (
    <div
      lang={locale}
      dir={dir}
      className="flex h-dvh w-full flex-col overflow-hidden bg-ois-bg text-ois-text"
    >
      <DesktopTopBar
        activeWindowId={activeWindowId}
        windowOrder={windowOrder}
        windows={windows}
        theme={theme}
        onChangeTheme={setTheme}
        onShowDesktop={minimizeAllWindows}
        onSelectApp={openApp}
      />

      <main
        ref={stageRef}
        className="relative flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden"
      >
        {!hasVisibleMobileApp && (
          <div className="h-full overflow-y-auto p-4 md:hidden">
            <DesktopShortcuts
              windows={windows}
              activeWindowId={activeWindowId}
              onOpenApp={openApp}
            />
          </div>
        )}

        {!hasVisibleWindowOnDesktop && (
          <DesktopEmptyWorkspace hasOpenWindows={openWindows.length > 0} />
        )}

        {openWindows.map((win) => {
          const app = getDesktopApp(win.appId);
          const AppComponent = app.component;
          return (
            <ApplicationWindowSurface
              key={win.windowId}
              app={app}
              windowState={win}
              isActive={activeWindowId === win.windowId && win.state !== 'minimized'}
              isDesktopViewport={isDesktopViewport}
              workspaceSize={workspaceSize}
              onFocus={() => focusWindow(win.windowId)}
              onMinimize={() => minimizeWindow(win.windowId)}
              onToggleMaximize={() => toggleMaximizeWindow(win.windowId)}
              onClose={() => closeWindow(win.windowId)}
              onMove={(x, y) => moveWindow(win.windowId, x, y)}
              onResize={(bounds) => resizeWindow(win.windowId, bounds)}
            >
              <AppComponent />
            </ApplicationWindowSurface>
          );
        })}
      </main>

      <DesktopDock
        windows={windows}
        activeWindowId={activeWindowId}
        onSelectApp={toggleDockApp}
      />
    </div>
  );
}
