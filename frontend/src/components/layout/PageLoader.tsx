import { Loader2 } from 'lucide-react';

/** @description Centered spinner used while a lazily loaded page downloads. */
export function PageLoader() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center text-brand-700 dark:text-brand-400"
      role="status"
    >
      <Loader2 className="h-7 w-7 animate-spin" aria-label="Loading" />
    </div>
  );
}
