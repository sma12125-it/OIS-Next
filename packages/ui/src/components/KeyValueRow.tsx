import type { ReactNode } from 'react';

export interface KeyValueRowProps {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export function KeyValueRow({ label, value, mono = false }: KeyValueRowProps) {
  return (
    <div className="flex flex-col gap-1 py-3 border-b border-ois-border-subtle last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-ois-text-muted">{label}</dt>
      <dd
        className={`text-sm font-medium text-ois-text sm:text-right ${
          mono ? 'font-mono tabular-nums' : ''
        }`.trim()}
      >
        {value}
      </dd>
    </div>
  );
}
