import { RotateCcw } from 'lucide-react';
import {
  KeyValueRow,
  OIS_THEME_STORAGE_KEY,
  StatusIndicator,
  Surface,
  ThemeSwitch,
} from '@ois/ui';
import { useDesktopStore } from '../../desktop/store.ts';

export function SettingsApp() {
  const theme = useDesktopStore((state) => state.theme);
  const setTheme = useDesktopStore((state) => state.setTheme);
  const resetThemeToSystem = useDesktopStore((state) => state.resetThemeToSystem);
  const openAppCount = useDesktopStore((state) => state.windowOrder.length);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-ois-text text-balance">
          Workspace Preferences
        </h2>
        <p className="text-sm text-ois-text-muted">
          Configure appearance and inspect active environment preferences for the OIS Web Desktop.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
        <Surface as="section" aria-label="Appearance and Theme" className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col gap-3 pb-4 border-b border-ois-border-subtle sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-ois-text">Color Theme</h3>
                <p className="text-sm text-ois-text-muted">
                  Switch between light and dark semantic surface palettes.
                </p>
              </div>
              <div className="shrink-0">
                <ThemeSwitch theme={theme} onChange={setTheme} />
              </div>
            </div>

            <dl className="mt-2">
              <KeyValueRow
                label="Active Theme"
                value={theme === 'dark' ? 'Dark' : 'Light'}
              />
              <KeyValueRow
                label="Storage Key"
                value={OIS_THEME_STORAGE_KEY}
                mono
              />
              <KeyValueRow
                label="Contrast Standard"
                value="WCAG AA Semantic Tokens"
              />
            </dl>
          </div>

          <div className="mt-4 pt-4 border-t border-ois-border-subtle flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ois-text-muted">
              Overrides follow browser color-scheme preference when reset.
            </p>
            <button
              type="button"
              onClick={resetThemeToSystem}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Use System Theme</span>
            </button>
          </div>
        </Surface>

        <Surface as="section" aria-label="Desktop Environment Summary" className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-ois-border-subtle">
              <div>
                <h3 className="text-base font-semibold text-ois-text">Environment Overview</h3>
                <p className="text-sm text-ois-text-muted">
                  Runtime shell configuration and session state.
                </p>
              </div>
              <StatusIndicator tone="info" label="M1 Baseline" />
            </div>

            <dl className="mt-2">
              <KeyValueRow label="Shell Mode" value="Web Desktop Environment" />
              <KeyValueRow
                label="Open Applications"
                value={`${openAppCount}`}
                mono
              />
              <KeyValueRow
                label="Theme Persistence"
                value="Browser Local Storage"
              />
              <KeyValueRow
                label="Direction Support"
                value="LTR / RTL Ready"
              />
            </dl>
          </div>
        </Surface>
      </div>
    </div>
  );
}
