export interface PointerEventLike {
  pointerId: number;
  clientX: number;
  clientY: number;
}

export interface PointerCaptureTarget {
  addEventListener: (type: string, listener: (event: PointerEventLike) => void) => void;
  removeEventListener: (type: string, listener: (event: PointerEventLike) => void) => void;
  setPointerCapture?: (pointerId: number) => void;
  releasePointerCapture?: (pointerId: number) => void;
  hasPointerCapture?: (pointerId: number) => boolean;
}

interface ActivePointerSession {
  pointerId: number;
  cleanup: () => void;
}

export interface PointerCaptureController {
  start: (
    element: PointerCaptureTarget,
    pointerId: number,
    onPointerMove: (event: PointerEventLike) => void,
  ) => void;
  end: (expectedPointerId?: number) => void;
  getActivePointerId: () => number | null;
}

export function createPointerCaptureController(): PointerCaptureController {
  let activeSession: ActivePointerSession | null = null;

  const end = (expectedPointerId?: number) => {
    const session = activeSession;
    if (!session) {
      return;
    }
    if (expectedPointerId !== undefined && session.pointerId !== expectedPointerId) {
      return;
    }

    activeSession = null;
    session.cleanup();
  };

  const start = (
    element: PointerCaptureTarget,
    pointerId: number,
    onPointerMove: (event: PointerEventLike) => void,
  ) => {
    end();

    const handlePointerMove = (moveEvent: PointerEventLike) => {
      if (
        moveEvent.pointerId !== pointerId ||
        activeSession?.pointerId !== pointerId
      ) {
        return;
      }
      onPointerMove(moveEvent);
    };

    const handlePointerEnd = (endEvent: PointerEventLike) => {
      if (endEvent.pointerId !== pointerId) {
        return;
      }
      end(pointerId);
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

    activeSession = {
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

  return {
    start,
    end,
    getActivePointerId: () => activeSession?.pointerId ?? null,
  };
}

export function isInteractiveTitleBarTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as { closest?: unknown }).closest !== 'function') {
    return false;
  }
  return Boolean((target as Element).closest('button'));
}
