import { Moon, Sun } from 'lucide-react';
import { useTheme } from './theme';

/** @description Header button that switches between light and dark mode. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const nextLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={nextLabel}
      title={nextLabel}
      className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft transition hover:bg-subtle hover:text-ink"
    >
      {theme === 'dark' ? (
        <Sun className="h-[18px] w-[18px]" />
      ) : (
        <Moon className="h-[18px] w-[18px]" />
      )}
    </button>
  );
}
