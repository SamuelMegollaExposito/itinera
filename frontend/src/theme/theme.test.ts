import { describe, expect, it } from 'vitest';
import { readPreference, resolveTheme, THEME_STORAGE_KEY } from './theme';

const storageWith = (value: string | null) => ({ getItem: () => value });

describe('theme resolution', () => {
  it('uses the explicit choice regardless of the OS', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('follows the OS when the preference is system', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('reads stored preferences and defaults to system', () => {
    expect(readPreference(storageWith('dark'))).toBe('dark');
    expect(readPreference(storageWith(null))).toBe('system');
    expect(readPreference(storageWith('purple'))).toBe('system');
    expect(THEME_STORAGE_KEY).toBe('itinera.theme');
  });
});
