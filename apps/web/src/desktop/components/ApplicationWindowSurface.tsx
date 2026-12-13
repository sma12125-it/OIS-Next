import {
  useCallback,
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { useTranslation } from '../../i18n/index.ts';
import { getLocalizedAppStrings } from '../appMetadata.ts';
import {
  createPointerCaptureController,
  isInteractiveTitleBarTarget,
  type PointerCaptureController,
} from '../pointerCaptureSession.ts';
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
  const { t } = useTranslation();
  const appStrings = getLocalizedAppStrings(app.id, t);
  const Icon = app.icon;
  const pointerControllerRef = useRef<PointerCaptureController | null>(null);
  if (!pointerControllerRef.current) {
    pointerControllerRef.current = createPointerCaptureController();
  }

  const isMinimized = windowState.state === 'minimized';
  const isMaximized = windowState.state === 'maximized';

  const isVisibleOnCurrentViewport = isDesktopViewport
    ? !isMinimized
    : isActive && !isMinimized;

  const canDragOrResize =
    isDesktopViewport && isVisibleOnCurrentViewport && windowState.state === 'normal';

  const endPointerSession = useCallback((expectedPointerId?: number) => {
    pointerControllerRef.current?.end(expectedPointerId);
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

    if (isInteractiveTitleBarTarget(event.target)) {
      return;
    }

    event.preventDefault();
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startX = windowState.bounds.x;
    const startY = windowState.bounds.y;

    pointerControllerRef.current?.start(
      event.currentTarget,
      event.pointerId,
      (moveEvent) => {
        const dx = moveEvent.clientX - startClientX;
        const dy = moveEvent.clientY - startClientY;
        onMove(startX + dx, startY + dy);
      },
    );
  };

  const handleTitleBarDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isDesktopViewport) {
      return;
    }
    if (isInteractiveTitleBarTarget(event.target)) {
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

    pointerControllerRef.current?.start(
      event.currentTarget,
      event.pointerId,
      (moveEvent) => {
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
      },
    );
  };

  const desktopFrameStyle =
    isDesktopViewport && isVisibleOnCurrentViewport
      ? isMaximized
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
      aria-label={appStrings.title}
      data-window-id={windowState.windowId}
      data-app-id={windowState.appId}
      data-window-state={windowState.state}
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
                isMaximized
                  ? 'inset-0 rounded-none border-0'
                  : `rounded-lg border ${
                      isActive
                        ? 'border-ois-accent shadow-lg ring-1 ring-ois-accent/25'
                        : 'border-ois-border shadow-sm'
                    }`
              }`
            : 'flex h-full w-full min-h-0 flex-col overflow-hidden bg-ois-surface'
      }
    >
      {canDragOrResize &&
        RESIZE_HANDLES.map((handle) => (
          <div
            key={handle.direction}
            aria-hidden="true"
            data-resize-direction={handle.direction}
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
              {appStrings.title}
            </h1>
            <span className="hidden sm:inline text-xs text-ois-text-muted whitespace-nowrap">
              <span aria-hidden="true">· </span>
              {appStrings.category}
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
                aria-label={t('desktop.windowMinimize', { app: appStrings.title })}
                title={t('common.minimize')}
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
                aria-label={
                  isMaximized
                    ? t('desktop.windowRestore', { app: appStrings.title })
                    : t('desktop.windowMaximize', { app: appStrings.title })
                }
                title={isMaximized ? t('common.restore') : t('common.maximize')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ois-border bg-ois-surface text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
              >
                {isMaximized ? (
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
            aria-label={t('desktop.windowClose', { app: appStrings.title })}
            title={t('common.close')}
            className="inline-flex min-h-[40px] min-w-[40px] md:min-h-[32px] md:min-w-[32px] md:h-8 items-center justify-center gap-1.5 rounded-md border border-ois-border bg-ois-surface px-3 md:px-2 text-xs font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="md:hidden">{t('common.close')}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">{children}</div>
    </section>
  );
}
