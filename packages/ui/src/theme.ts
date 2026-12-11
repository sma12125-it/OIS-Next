export type ThemeMode = 'light' | 'dark';

export const OIS_THEME_STORAGE_KEY = 'ois-next-theme';

export function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }

  try {
    const stored = window.localStorage.getItem(OIS_THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access restrictions
  }

  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }

  return 'light';
}

export interface ApplyThemeOptions {
  persist?: boolean;
}

export function applyThemeToDocument(
  theme: ThemeMode,
  options: ApplyThemeOptions = {},
): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.colorScheme = theme;

  if (options.persist ?? true) {
    try {
      window.localStorage.setItem(OIS_THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access restrictions
    }
  }
}

export function resetThemeToSystemPreference(): ThemeMode {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'light';
  }

  try {
    window.localStorage.removeItem(OIS_THEME_STORAGE_KEY);
  } catch {
    // Ignore storage access restrictions
  }

  const systemTheme: ThemeMode =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';

  applyThemeToDocument(systemTheme, { persist: false });

  return systemTheme;
}
