import type { ReactNode } from 'react';

export interface SurfaceProps {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}

export function Surface({ children, className = '', as = 'div' }: SurfaceProps) {
  const Component = as;
  return (
    <Component
      className={`rounded-lg border border-ois-border bg-ois-surface ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
