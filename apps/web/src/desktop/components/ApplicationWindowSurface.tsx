import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { DesktopAppDefinition } from '../types.ts';

export interface ApplicationWindowSurfaceProps {
  app: DesktopAppDefinition;
  isActive: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function ApplicationWindowSurface({
  app,
  isActive,
  onClose,
  children,
}: ApplicationWindowSurfaceProps) {
  const Icon = app.icon;

  return (
    <section
      aria-label={app.title}
      hidden={!isActive}
      className={
        isActive
          ? 'flex h-full min-h-0 flex-col bg-ois-surface md:rounded-lg md:border md:border-ois-border overflow-hidden'
          : 'hidden'
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-ois-border bg-ois-surface-subtle/60 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-ois-accent-soft text-ois-accent">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="truncate text-base font-semibold tracking-tight text-ois-text">
              {app.title}
            </h1>
            <span className="hidden sm:inline text-xs text-ois-text-muted whitespace-nowrap">
              · {app.category}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${app.title}`}
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1.5 rounded-md border border-ois-border bg-ois-surface px-2.5 py-1.5 text-xs font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
        >
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Close</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
    </section>
  );
}
