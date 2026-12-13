import { useTranslation } from '../../i18n/index.ts';
import { getLocalizedAppStrings } from '../appMetadata.ts';
import { DESKTOP_APPS } from '../registry.ts';
import type { DesktopAppId, DesktopWindowState, WindowId } from '../types.ts';

export interface DesktopShortcutsProps {
  windows: Record<WindowId, DesktopWindowState>;
  activeWindowId: WindowId | null;
  onOpenApp: (id: DesktopAppId) => void;
}

export function DesktopShortcuts({
  windows,
  activeWindowId,
  onOpenApp,
}: DesktopShortcutsProps) {
  const { t } = useTranslation();
  const windowList = Object.values(windows);

  return (
    <section aria-label={t('desktop.applicationsHeading')} className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-ois-text">
          {t('desktop.applicationsHeading')}
        </h2>
        <p className="text-sm text-ois-text-muted">
          {t('desktop.applicationsSubheading')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              onClick={() => onOpenApp(app.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group w-full min-h-[56px] rounded-lg border p-3.5 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
                isActive
                  ? 'border-ois-accent bg-ois-surface'
                  : 'border-ois-border bg-ois-surface hover:bg-ois-surface-hover'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors ${
                    isActive || (isOpen && !isMinimized)
                      ? 'bg-ois-accent-soft text-ois-accent'
                      : 'bg-ois-surface-subtle text-ois-text-secondary group-hover:text-ois-text'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-ois-text">
                      {appStrings.title}
                    </span>
                    {isOpen ? (
                      <span
                        className={`shrink-0 text-xs font-medium ${
                          isActive ? 'text-ois-accent' : 'text-ois-text-muted'
                        }`}
                      >
                        {isActive
                          ? t('common.active')
                          : isMinimized
                            ? t('common.minimized')
                            : t('common.open')}
                      </span>
                    ) : (
                      <span className="sr-only">{t('desktop.stateSuffixClosed')}</span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-ois-text-muted">
                    {appStrings.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
