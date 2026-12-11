import type {
  DesktopAppMetadata,
  ResizeDirection,
  WindowBounds,
  WindowConstraints,
  WindowSize,
} from './types.ts';

function clampNumber(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.max(min, Math.min(value, max));
}

export function clampWindowBounds(
  bounds: WindowBounds,
  workspace: WindowSize | null,
  constraints: WindowConstraints,
): WindowBounds {
  if (!workspace || workspace.width <= 0 || workspace.height <= 0) {
    return {
      x: Math.max(0, Math.round(bounds.x)),
      y: Math.max(0, Math.round(bounds.y)),
      width: Math.max(constraints.minWidth, Math.round(bounds.width)),
      height: Math.max(constraints.minHeight, Math.round(bounds.height)),
    };
  }

  const effectiveMinWidth = Math.min(constraints.minWidth, workspace.width);
  const effectiveMinHeight = Math.min(constraints.minHeight, workspace.height);

  const width = Math.round(clampNumber(bounds.width, effectiveMinWidth, workspace.width));
  const height = Math.round(clampNumber(bounds.height, effectiveMinHeight, workspace.height));
  const x = Math.round(clampNumber(bounds.x, 0, Math.max(0, workspace.width - width)));
  const y = Math.round(clampNumber(bounds.y, 0, Math.max(0, workspace.height - height)));

  return { x, y, width, height };
}

export function clampWindowPosition(
  x: number,
  y: number,
  size: WindowSize,
  workspace: WindowSize | null,
): { x: number; y: number } {
  if (!workspace || workspace.width <= 0 || workspace.height <= 0) {
    return {
      x: Math.max(0, Math.round(x)),
      y: Math.max(0, Math.round(y)),
    };
  }

  return {
    x: Math.round(clampNumber(x, 0, Math.max(0, workspace.width - size.width))),
    y: Math.round(clampNumber(y, 0, Math.max(0, workspace.height - size.height))),
  };
}

export function computeInitialWindowBounds(
  app: Pick<DesktopAppMetadata, 'defaultSize' | 'minSize'>,
  existingCount: number,
  workspace: WindowSize | null,
): WindowBounds {
  const cascadeStep = (existingCount % 5) * 32;
  const rawBounds: WindowBounds = {
    x: 24 + cascadeStep,
    y: 20 + cascadeStep,
    width: app.defaultSize.width,
    height: app.defaultSize.height,
  };

  return clampWindowBounds(rawBounds, workspace, app.minSize);
}

export function computeResizedWindowBounds(
  startBounds: WindowBounds,
  direction: ResizeDirection,
  dx: number,
  dy: number,
  workspace: WindowSize | null,
  constraints: WindowConstraints,
): WindowBounds {
  const maxWidth = workspace && workspace.width > 0 ? workspace.width : Number.POSITIVE_INFINITY;
  const maxHeight = workspace && workspace.height > 0 ? workspace.height : Number.POSITIVE_INFINITY;

  const effectiveMinWidth = Math.min(constraints.minWidth, maxWidth);
  const effectiveMinHeight = Math.min(constraints.minHeight, maxHeight);

  let nextX = startBounds.x;
  let nextY = startBounds.y;
  let nextWidth = startBounds.width;
  let nextHeight = startBounds.height;

  if (direction.includes('e')) {
    const availableWidth = Number.isFinite(maxWidth) ? maxWidth - startBounds.x : Number.POSITIVE_INFINITY;
    nextWidth = clampNumber(startBounds.width + dx, effectiveMinWidth, availableWidth);
  }

  if (direction.includes('w')) {
    const rightEdge = startBounds.x + startBounds.width;
    const minX = 0;
    const maxX = rightEdge - effectiveMinWidth;
    nextX = clampNumber(startBounds.x + dx, minX, maxX);
    nextWidth = rightEdge - nextX;
  }

  if (direction.includes('s')) {
    const availableHeight = Number.isFinite(maxHeight) ? maxHeight - startBounds.y : Number.POSITIVE_INFINITY;
    nextHeight = clampNumber(startBounds.height + dy, effectiveMinHeight, availableHeight);
  }

  if (direction.includes('n')) {
    const bottomEdge = startBounds.y + startBounds.height;
    const minY = 0;
    const maxY = bottomEdge - effectiveMinHeight;
    nextY = clampNumber(startBounds.y + dy, minY, maxY);
    nextHeight = bottomEdge - nextY;
  }

  return clampWindowBounds(
    {
      x: nextX,
      y: nextY,
      width: nextWidth,
      height: nextHeight,
    },
    workspace,
    constraints,
  );
}
