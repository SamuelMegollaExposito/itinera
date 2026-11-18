import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { readPreference, resolveTheme, THEME_STORAGE_KEY, ThemeContext } from './theme';
import type { ThemeContextValue, ThemePreference } from './theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * @description Owns the colour theme. It toggles the `dark` class on `<html>` (Tailwind
 * `darkMode: 'class'` + the CSS variables in index.css), persists explicit choices and,
 * while the preference is `system`, follows OS changes live.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readPreference(localStorage),
  );
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);

  // Listen to the operating system switching between light and dark.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(preference, systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      theme,
      setPreference,
      toggle: () => setPreference(theme === 'dark' ? 'light' : 'dark'),
    }),
    [preference, theme, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
