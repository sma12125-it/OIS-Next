import { useTranslation } from '../../i18n/index.ts';
import { getLocalizedAppStrings } from '../appMetadata.ts';
import { DESKTOP_APPS } from '../registry.ts';
import type { DesktopAppId, DesktopWindowState, WindowId } from '../types.ts';

export interface DesktopDockProps {
  windows: Record<WindowId, DesktopWindowState>;
  activeWindowId: WindowId | null;
  onSelectApp: (id: DesktopAppId) => void;
}

export function DesktopDock({ windows, activeWindowId, onSelectApp }: DesktopDockProps) {
  const { t } = useTranslation();
  const windowList = Object.values(windows);

  return (
    <footer className="shrink-0 border-t border-ois-border bg-ois-surface">
      <div className="w-full overflow-x-auto overscroll-x-contain">
        <nav
          aria-label={t('desktop.dockAriaLabel')}
          className="mx-auto flex h-14 w-max min-w-full items-center justify-center gap-2 px-3 sm:px-6"
        >
          {DESKTOP_APPS.map((app) => {
            const Icon = app.icon;
            const appStrings = getLocalizedAppStrings(app.id, t);
            const win = windowList.find((candidate) => candidate.appId === app.id);
            const isOpen = Boolean(win);
            const isMinimized = win?.state === 'minimized';
            const isActive = Boolean(win && activeWindowId === win.windowId && !isMinimized);

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApp(app.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-pressed={isActive}
                className={`relative inline-flex min-h-[44px] md:min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 sm:px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
                  isActive
                    ? 'bg-ois-accent-soft text-ois-accent'
                    : isOpen && !isMinimized
                      ? 'text-ois-text hover:bg-ois-surface-hover'
                      : isMinimized
                        ? 'text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-text'
                        : 'text-ois-text-secondary hover:bg-ois-surface-hover hover:text-ois-text'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{appStrings.title}</span>
                <span className="sr-only">
                  {isActive
                    ? t('desktop.stateSuffixActive')
                    : isMinimized
                      ? t('desktop.stateSuffixMinimized')
                      : isOpen
                        ? t('desktop.stateSuffixOpen')
                        : t('desktop.stateSuffixClosed')}
                </span>
                {isOpen && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-1 inset-x-0 mx-auto h-0.5 rounded-full transition-colors ${
                      isActive
                        ? 'w-6 bg-ois-accent'
                        : isMinimized
                          ? 'w-2.5 bg-ois-text-muted/70'
                          : 'w-4 bg-ois-text-secondary'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </footer>
  );
}
