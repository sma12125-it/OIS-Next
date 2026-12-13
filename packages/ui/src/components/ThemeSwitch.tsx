import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../theme.ts';

export interface ThemeSwitchLabels {
  groupLabel?: string;
  light?: string;
  lightAria?: string;
  dark?: string;
  darkAria?: string;
}

export interface ThemeSwitchProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  compact?: boolean;
  labels?: ThemeSwitchLabels;
}

export function ThemeSwitch({ theme, onChange, compact = false, labels }: ThemeSwitchProps) {
  const groupLabel = labels?.groupLabel ?? 'Color theme';
  const lightLabel = labels?.light ?? 'Light';
  const lightAria = labels?.lightAria ?? 'Light theme';
  const darkLabel = labels?.dark ?? 'Dark';
  const darkAria = labels?.darkAria ?? 'Dark theme';

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="inline-flex items-center rounded-lg border border-ois-border bg-ois-surface-subtle p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange('light')}
        aria-pressed={theme === 'light'}
        aria-label={lightAria}
        title={lightAria}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
          compact ? 'min-h-[32px] min-w-[32px] px-2 sm:px-2.5 py-1' : 'px-3 py-1.5'
        } ${
          theme === 'light'
            ? 'bg-ois-surface text-ois-text shadow-xs'
            : 'text-ois-text-muted hover:text-ois-text'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : undefined}>{lightLabel}</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('dark')}
        aria-pressed={theme === 'dark'}
        aria-label={darkAria}
        title={darkAria}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring ${
          compact ? 'min-h-[32px] min-w-[32px] px-2 sm:px-2.5 py-1' : 'px-3 py-1.5'
        } ${
          theme === 'dark'
            ? 'bg-ois-surface text-ois-text shadow-xs'
            : 'text-ois-text-muted hover:text-ois-text'
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : undefined}>{darkLabel}</span>
      </button>
    </div>
  );
}
