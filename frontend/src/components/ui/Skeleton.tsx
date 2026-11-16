import { cn } from '@/lib/cn';

/**
 * @description Placeholder block with a shimmer sweep, shown while data loads.
 * Skeletons keep the layout stable (no jumping) and feel faster than spinners.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden rounded-lg bg-line/70',
        'before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer',
        'before:bg-gradient-to-r before:from-transparent before:via-white/60 dark:before:via-white/5 dark:before:via-white/5 before:to-transparent',
        className,
      )}
    />
  );
}
