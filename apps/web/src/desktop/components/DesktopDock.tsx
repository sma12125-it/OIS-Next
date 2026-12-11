import { DESKTOP_APPS } from '../registry.ts';
import type { DesktopAppId } from '../types.ts';

export interface DesktopDockProps {
  openAppIds: DesktopAppId[];
  activeAppId: DesktopAppId | null;
  onSelectApp: (id: DesktopAppId) => void;
}

export function DesktopDock({ openAppIds, activeAppId, onSelectApp }: DesktopDockProps) {
  return (
    <footer className="shrink-0 border-t border-ois-border bg-ois-surface">
      <nav
        aria-label="Application dock"
        className="mx-auto flex h-14 max-w-7xl items-center justify-center gap-2 px-3 sm:px-6"
      >
        {DESKTOP_APPS.map((app) => {
          const Icon = app.icon;
          const isOpen = openAppIds.includes(app.id);
          const isActive = activeAppId === app.id;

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
                  : isOpen
                    ? 'text-ois-text hover:bg-ois-surface-hover'
                    : 'text-ois-text-secondary hover:bg-ois-surface-hover hover:text-ois-text'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{app.title}</span>
              <span className="sr-only">
                {isActive ? ' (active)' : isOpen ? ' (open)' : ' (closed)'}
              </span>
              {isOpen && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 h-0.5 rounded-full transition-colors ${
                    isActive ? 'w-6 bg-ois-accent' : 'w-4 bg-ois-text-muted'
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
