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
      className={`rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
