import clsx from 'clsx';
import type { ClassValue } from 'clsx';

/** Joins conditional class names: `cn('a', isActive && 'b')`. */
export function cn(...values: ClassValue[]): string {
  return clsx(values);
}
