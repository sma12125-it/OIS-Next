import { LayoutGrid, RotateCcw } from 'lucide-react';
import { ThemeSwitch, type ThemeMode } from '@ois/ui';
import { getDesktopApp } from '../registry.ts';
import type { DesktopAppId, DesktopWindowState, WindowId } from '../types.ts';

export interface DesktopTopBarProps {
  activeWindowId: WindowId | null;
  windowOrder: WindowId[];
  windows: Record<WindowId, DesktopWindowState>;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onShowDesktop: () => void;
  onSelectApp: (id: DesktopAppId) => void;
}

export function DesktopTopBar({
  activeWindowId,
  windowOrder,
  windows,
  theme,
  onChangeTheme,
  onShowDesktop,
  onSelectApp,
}: DesktopTopBarProps) {
  const activeWindow = activeWindowId ? windows[activeWindowId] : undefined;
  const activeApp =
    activeWindow && activeWindow.state !== 'minimized'
      ? getDesktopApp(activeWindow.appId)
      : null;

  const hasVisibleWindow = windowOrder.some((windowId) => {
    const win = windows[windowId];
    return Boolean(win && win.state !== 'minimized');
  });

  let resumableWindow: DesktopWindowState | null = null;
  if (!hasVisibleWindow && windowOrder.length > 0) {
    for (const windowId of windowOrder) {
      const win = windows[windowId];
      if (win && (!resumableWindow || win.zIndex > resumableWindow.zIndex)) {
        resumableWindow = win;
      }
    }
  }
  const resumableApp = resumableWindow ? getDesktopApp(resumableWindow.appId) : null;

  return (
    <header className="shrink-0 border-b border-ois-border bg-ois-surface">
      <div className="mx-auto flex h-12 md:h-14 max-w-7xl items-center justify-between gap-2 sm:gap-6 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center justify-self-start min-w-0">
          <button
            type="button"
            onClick={onShowDesktop}
            title={hasVisibleWindow ? 'Show desktop' : undefined}
            className="text-base font-semibold tracking-tight text-ois-text whitespace-nowrap shrink-0 rounded-md px-1 py-1 text-start transition-colors hover:text-ois-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            OIS Next
          </button>
        </div>

        <div className="hidden md:flex min-w-0 max-w-xs items-center justify-center justify-self-center">
          <span className="truncate text-sm font-medium text-ois-text-secondary">
            {activeApp ? activeApp.title : 'Desktop Workspace'}
          </span>
        </div>

        <div className="flex items-center justify-end justify-self-end gap-2 sm:gap-3 min-w-0 shrink-0">
          {hasVisibleWindow ? (
            <button
              type="button"
              onClick={onShowDesktop}
              title="Minimize all windows"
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
              aria-label={`Return to ${resumableApp.title}`}
              title={`Return to ${resumableApp.title}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 sm:hidden" aria-hidden="true" />
              <span className="sm:hidden">Resume</span>
              <span className="hidden sm:inline">Return to {resumableApp.title}</span>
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
