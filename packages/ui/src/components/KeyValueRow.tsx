import type { ReactNode } from 'react';

export interface KeyValueRowProps {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export function KeyValueRow({ label, value, mono = false }: KeyValueRowProps) {
  return (
    <div className="flex flex-col gap-1 py-3 border-b border-slate-100 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:border-slate-800/80">
      <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={`text-sm font-medium text-slate-900 dark:text-slate-100 sm:text-right ${
          mono ? 'font-mono tabular-nums' : ''
        }`.trim()}
      >
        {value}
      </dd>
    </div>
  );
}
