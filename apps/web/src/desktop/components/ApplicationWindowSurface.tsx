import {
  useCallback,
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type {
  DesktopAppDefinition,
  DesktopWindowState,
  ResizeDirection,
  WindowBounds,
  WindowSize,
} from '../types.ts';
import { computeResizedWindowBounds } from '../windowGeometry.ts';

export interface ApplicationWindowSurfaceProps {
  app: DesktopAppDefinition;
  windowState: DesktopWindowState;
  isActive: boolean;
  isDesktopViewport: boolean;
  workspaceSize: WindowSize | null;
  onFocus: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (bounds: WindowBounds) => void;
  children: ReactNode;
}

interface ActivePointerSession {
  pointerId: number;
  cleanup: () => void;
}

const RESIZE_HANDLES: ReadonlyArray<{
  direction: ResizeDirection;
  className: string;
}> = [
  { direction: 'n', className: 'top-0 inset-x-2 h-1.5 cursor-n-resize' },
  { direction: 's', className: 'bottom-0 inset-x-2 h-1.5 cursor-s-resize' },
  { direction: 'e', className: 'right-0 inset-y-2 w-1.5 cursor-e-resize' },
  { direction: 'w', className: 'left-0 inset-y-2 w-1.5 cursor-w-resize' },
  { direction: 'nw', className: 'top-0 left-0 h-3 w-3 cursor-nw-resize' },
  { direction: 'ne', className: 'top-0 right-0 h-3 w-3 cursor-ne-resize' },
  { direction: 'sw', className: 'bottom-0 left-0 h-3 w-3 cursor-sw-resize' },
  { direction: 'se', className: 'bottom-0 right-0 h-3 w-3 cursor-se-resize' },
];

export function ApplicationWindowSurface({
  app,
  windowState,
  isActive,
  isDesktopViewport,
  workspaceSize,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  onResize,
  children,
}: ApplicationWindowSurfaceProps) {
  const Icon = app.icon;
  const activeSessionRef = useRef<ActivePointerSession | null>(null);

  const isVisibleOnCurrentViewport = isDesktopViewport
    ? !windowState.isMinimized
    : isActive && !windowState.isMinimized;

  const canDragOrResize =
    isDesktopViewport && isVisibleOnCurrentViewport && !windowState.isMaximized;

  const endPointerSession = useCallback((expectedPointerId?: number) => {
    const session = activeSessionRef.current;
    if (!session) {
      return;
    }
    if (expectedPointerId !== undefined && session.pointerId !== expectedPointerId) {
      return;
    }

    activeSessionRef.current = null;
    session.cleanup();
  }, []);

  useEffect(() => {
    if (!canDragOrResize) {
      endPointerSession();
    }
  }, [canDragOrResize, endPointerSession]);

  useEffect(() => {
    return () => {
      endPointerSession();
    };
  }, [endPointerSession]);

  const startPointerCaptureSession = (
    element: HTMLDivElement,
    pointerId: number,
    onPointerMove: (event: globalThis.PointerEvent) => void,
  ) => {
    endPointerSession();

    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      if (
        moveEvent.pointerId !== pointerId ||
        activeSessionRef.current?.pointerId !== pointerId
      ) {
        return;
      }
      onPointerMove(moveEvent);
    };

    const handlePointerEnd = (endEvent: globalThis.PointerEvent) => {
      if (endEvent.pointerId !== pointerId) {
        return;
      }
      endPointerSession(pointerId);
    };

    element.addEventListener('pointermove', handlePointerMove);
    element.addEventListener('pointerup', handlePointerEnd);
    element.addEventListener('pointercancel', handlePointerEnd);
    element.addEventListener('lostpointercapture', handlePointerEnd);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) {
        return;
      }
      cleaned = true;

      element.removeEventListener('pointermove', handlePointerMove);
      element.removeEventListener('pointerup', handlePointerEnd);
      element.removeEventListener('pointercancel', handlePointerEnd);
      element.removeEventListener('lostpointercapture', handlePointerEnd);

      try {
        if (
          typeof element.releasePointerCapture === 'function' &&
          (typeof element.hasPointerCapture !== 'function' ||
            element.hasPointerCapture(pointerId))
        ) {
          element.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture was already released or element detached
      }
    };

    activeSessionRef.current = {
      pointerId,
      cleanup,
    };

    try {
      if (typeof element.setPointerCapture === 'function') {
        element.setPointerCapture(pointerId);
      }
    } catch {
      // Ignore if pointer cannot be captured (e.g. synthetic test dispatch)
    }
  };

  const handleTitleBarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isActive) {
      onFocus();
    }

    if (!canDragOrResize) {
      return;
    }

    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) {
      return;
    }

    event.preventDefault();
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startX = windowState.bounds.x;
    const startY = windowState.bounds.y;

    startPointerCaptureSession(event.currentTarget, event.pointerId, (moveEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      onMove(startX + dx, startY + dy);
    });
  };

  const handleTitleBarDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isDesktopViewport) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) {
      return;
    }
    onToggleMaximize();
  };

  const handleResizePointerDown = (
    direction: ResizeDirection,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (!canDragOrResize) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (!isActive) {
      onFocus();
    }

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startBounds: WindowBounds = { ...windowState.bounds };

    startPointerCaptureSession(event.currentTarget, event.pointerId, (moveEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      const nextBounds = computeResizedWindowBounds(
        startBounds,
        direction,
        dx,
        dy,
        workspaceSize,
        app.minSize,
      );
      onResize(nextBounds);
    });
  };

  const desktopFrameStyle =
    isDesktopViewport && isVisibleOnCurrentViewport
      ? windowState.isMaximized
        ? { zIndex: windowState.zIndex }
        : {
            left: `${windowState.bounds.x}px`,
            top: `${windowState.bounds.y}px`,
            width: `${windowState.bounds.width}px`,
            height: `${windowState.bounds.height}px`,
            zIndex: windowState.zIndex,
          }
      : undefined;

  return (
    <section
      aria-label={app.title}
      hidden={!isVisibleOnCurrentViewport}
      onPointerDownCapture={() => {
        if (isVisibleOnCurrentViewport && !isActive) {
          onFocus();
        }
      }}
      style={desktopFrameStyle}
      className={
        !isVisibleOnCurrentViewport
          ? 'hidden'
          : isDesktopViewport
            ? `absolute flex flex-col overflow-hidden bg-ois-surface transition-shadow ${
                windowState.isMaximized
                  ? 'inset-0 rounded-none border border-ois-border'
                  : 'rounded-lg border'
              } ${
                isActive
                  ? 'border-ois-accent shadow-lg ring-1 ring-ois-accent/25'
                  : 'border-ois-border shadow-sm'
              }`
            : 'flex h-full w-full min-h-0 flex-col overflow-hidden bg-ois-surface'
      }
    >
      {canDragOrResize &&
        RESIZE_HANDLES.map((handle) => (
          <div
            key={handle.direction}
            aria-hidden="true"
            onPointerDown={(event) => handleResizePointerDown(handle.direction, event)}
            className={`absolute z-20 touch-none ${handle.className}`}
          />
        ))}

      <div
        onPointerDown={handleTitleBarPointerDown}
        onDoubleClick={handleTitleBarDoubleClick}
        className={`flex shrink-0 items-center justify-between gap-4 border-b border-ois-border px-4 py-2.5 sm:px-5 ${
          canDragOrResize ? 'cursor-grab active:cursor-grabbing select-none touch-none' : ''
        } ${
          isActive ? 'bg-ois-surface' : 'bg-ois-surface-subtle/80'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
              isActive
                ? 'bg-ois-accent-soft text-ois-accent'
                : 'bg-ois-surface-subtle text-ois-text-secondary'
            }`}
          >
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

        <div className="flex items-center gap-1.5 shrink-0">
          {isDesktopViewport && (
            <>
              <button
                type="button"
                onClick={() => {
                  endPointerSession();
                  onMinimize();
                }}
                aria-label={`Minimize ${app.title}`}
                title="Minimize"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ois-border bg-ois-surface text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
              >
                <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  endPointerSession();
                  onToggleMaximize();
                }}
                aria-label={windowState.isMaximized ? `Restore ${app.title}` : `Maximize ${app.title}`}
                title={windowState.isMaximized ? 'Restore' : 'Maximize'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ois-border bg-ois-surface text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
              >
                {windowState.isMaximized ? (
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              endPointerSession();
              onClose();
            }}
            aria-label={`Close ${app.title}`}
            title="Close"
            className="inline-flex min-h-[36px] min-w-[36px] md:min-h-[32px] md:min-w-[32px] md:h-8 items-center justify-center gap-1.5 rounded-md border border-ois-border bg-ois-surface px-2.5 md:px-2 text-xs font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="md:hidden">Close</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">{children}</div>
    </section>
  );
}
