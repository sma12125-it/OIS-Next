import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../theme.ts';

export interface ThemeSwitchProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  compact?: boolean;
}

export function ThemeSwitch({ theme, onChange, compact = false }: ThemeSwitchProps) {
  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center rounded-lg border border-ois-border bg-ois-surface-subtle p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange('light')}
        aria-pressed={theme === 'light'}
        aria-label="Light theme"
        title="Light theme"
        className={`inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
          compact ? 'min-h-[32px] min-w-[32px] px-2 sm:px-2.5 py-1' : 'px-3 py-1.5'
        } ${
          theme === 'light'
            ? 'bg-ois-surface text-ois-text shadow-xs'
            : 'text-ois-text-muted hover:text-ois-text'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : undefined}>Light</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('dark')}
        aria-pressed={theme === 'dark'}
        aria-label="Dark theme"
        title="Dark theme"
        className={`inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
          compact ? 'min-h-[32px] min-w-[32px] px-2 sm:px-2.5 py-1' : 'px-3 py-1.5'
        } ${
          theme === 'dark'
            ? 'bg-ois-surface text-ois-text shadow-xs'
            : 'text-ois-text-muted hover:text-ois-text'
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : undefined}>Dark</span>
      </button>
    </div>
  );
}
