import { LayoutGrid } from 'lucide-react';
import { ThemeSwitch, type ThemeMode } from '@ois/ui';
import { getDesktopApp } from '../registry.ts';
import type { DesktopAppId, DesktopWindowState } from '../types.ts';

export interface DesktopTopBarProps {
  activeAppId: DesktopAppId | null;
  openAppIds: DesktopAppId[];
  windows: Partial<Record<DesktopAppId, DesktopWindowState>>;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onShowDesktop: () => void;
  onSelectApp: (id: DesktopAppId) => void;
}

export function DesktopTopBar({
  activeAppId,
  openAppIds,
  windows,
  theme,
  onChangeTheme,
  onShowDesktop,
  onSelectApp,
}: DesktopTopBarProps) {
  const activeApp = activeAppId ? getDesktopApp(activeAppId) : null;
  const hasVisibleWindow = openAppIds.some((id) => {
    const win = windows[id];
    return Boolean(win && !win.isMinimized);
  });
  const resumableAppId =
    !hasVisibleWindow && openAppIds.length > 0 ? openAppIds[openAppIds.length - 1] : null;
  const resumableApp = resumableAppId ? getDesktopApp(resumableAppId) : null;

  return (
    <header className="shrink-0 border-b border-ois-border bg-ois-surface">
      <div className="mx-auto flex h-12 md:h-14 max-w-7xl items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={onShowDesktop}
          className="text-base font-semibold tracking-tight text-ois-text whitespace-nowrap shrink-0 rounded-md px-1 py-1 text-start transition-colors hover:text-ois-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
        >
          OIS Next
        </button>

        <div className="hidden md:flex min-w-0 items-center justify-center">
          <span className="truncate text-sm font-medium text-ois-text-secondary">
            {activeApp ? activeApp.title : 'Desktop Workspace'}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0">
          {hasVisibleWindow ? (
            <button
              type="button"
              onClick={onShowDesktop}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="md:hidden">Apps</span>
              <span className="hidden md:inline">Desktop</span>
            </button>
          ) : resumableApp ? (
            <button
              type="button"
              onClick={() => onSelectApp(resumableApp.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <span>Return to {resumableApp.title}</span>
            </button>
          ) : (
            <span className="hidden sm:inline text-xs font-medium text-ois-text-muted whitespace-nowrap">
              Workspace Ready
            </span>
          )}

          <ThemeSwitch theme={theme} onChange={onChangeTheme} compact />
        </div>
      </div>
    </header>
  );
}
