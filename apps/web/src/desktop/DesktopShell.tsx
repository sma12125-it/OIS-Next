import { useEffect } from 'react';
import { applyThemeToDocument } from '@ois/ui';
import { ApplicationWindowSurface } from './components/ApplicationWindowSurface.tsx';
import { DesktopDock } from './components/DesktopDock.tsx';
import { DesktopShortcuts } from './components/DesktopShortcuts.tsx';
import { DesktopTopBar } from './components/DesktopTopBar.tsx';
import { DESKTOP_APPS, getDesktopApp } from './registry.ts';
import { useDesktopStore } from './store.ts';

export function DesktopShell() {
  const openAppIds = useDesktopStore((state) => state.openAppIds);
  const activeAppId = useDesktopStore((state) => state.activeAppId);
  const theme = useDesktopStore((state) => state.theme);
  const openApp = useDesktopStore((state) => state.openApp);
  const closeApp = useDesktopStore((state) => state.closeApp);
  const setActiveApp = useDesktopStore((state) => state.setActiveApp);
  const setTheme = useDesktopStore((state) => state.setTheme);

  useEffect(() => {
    applyThemeToDocument(theme, { persist: false });
  }, [theme]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ois-bg text-ois-text">
      <DesktopTopBar
        activeAppId={activeAppId}
        openAppIds={openAppIds}
        theme={theme}
        onChangeTheme={setTheme}
        onShowDesktop={() => setActiveApp(null)}
        onSelectApp={openApp}
      />

      <main className="flex-1 min-h-0 overflow-hidden">
        <div className="mx-auto flex h-full max-w-7xl flex-col md:flex-row md:gap-6 md:p-6">
          <aside
            aria-label="Desktop shortcuts"
            className="hidden md:block md:w-64 shrink-0 overflow-y-auto"
          >
            <DesktopShortcuts
              openAppIds={openAppIds}
              activeAppId={activeAppId}
              onOpenApp={openApp}
              variant="rail"
            />
          </aside>

          <div className="flex-1 min-h-0 min-w-0 flex flex-col">
            {activeAppId === null && (
              <>
                <div className="h-full overflow-y-auto p-4 md:hidden">
                  <DesktopShortcuts
                    openAppIds={openAppIds}
                    activeAppId={activeAppId}
                    onOpenApp={openApp}
                    variant="launcher"
                  />
                </div>

                <div className="hidden md:flex h-full items-center justify-center rounded-lg border border-ois-border bg-ois-surface p-8">
                  <div className="max-w-md space-y-4 text-center">
                    <div className="space-y-2">
                      <h1 className="text-xl font-semibold tracking-tight text-ois-text text-balance">
                        OIS Web Desktop Environment
                      </h1>
                      <p className="text-sm leading-relaxed text-ois-text-muted">
                        {openAppIds.length > 0
                          ? 'Running applications stay active in the dock. Select an application below to resume or open a workspace tool.'
                          : 'No applications are currently open. Launch an application from Shortcuts or the Dock below.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                      {(openAppIds.length > 0
                        ? openAppIds.map((id) => getDesktopApp(id))
                        : DESKTOP_APPS
                      ).map((app) => {
                        const Icon = app.icon;
                        const isOpen = openAppIds.includes(app.id);
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => openApp(app.id)}
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-ois-border bg-ois-surface-subtle px-4 py-2 text-sm font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-ois-accent" aria-hidden="true" />
                            <span>{isOpen ? `Resume ${app.title}` : `Open ${app.title}`}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {openAppIds.map((appId) => {
              const app = getDesktopApp(appId);
              const AppComponent = app.component;
              return (
                <ApplicationWindowSurface
                  key={app.id}
                  app={app}
                  isActive={activeAppId === app.id}
                  onClose={() => closeApp(app.id)}
                >
                  <AppComponent />
                </ApplicationWindowSurface>
              );
            })}
          </div>
        </div>
      </main>

      <DesktopDock
        openAppIds={openAppIds}
        activeAppId={activeAppId}
        onSelectApp={openApp}
      />
    </div>
  );
}
