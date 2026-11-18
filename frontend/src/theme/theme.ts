import { createContext, useContext } from 'react';

/** What the user picked. `system` follows the operating system setting. */
export type ThemePreference = 'light' | 'dark' | 'system';
/** What is actually on screen. */
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'itinera.theme';

/**
 * @description Pure resolution of the preference (unit tested).
 * @param preference - Stored choice.
 * @param systemPrefersDark - Result of the `prefers-color-scheme: dark` media query.
 */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

/** @returns The stored preference, defaulting to `system` (also for invalid values). */
export function readPreference(storage: Pick<Storage, 'getItem'>): ThemePreference {
  const value = storage.getItem(THEME_STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
}

export interface ThemeContextValue {
  preference: ThemePreference;
  theme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  /** Switches to the opposite of what is on screen (an explicit choice). */
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

/** @returns The theme context. Must be used under `<ThemeProvider>`. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within <ThemeProvider>');
  return context;
}
