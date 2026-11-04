import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

/** @description Brand mark: a map pin inside a rounded square + wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn('group inline-flex items-center gap-2', className)}
      aria-label="Itinera home"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 shadow-sm transition group-hover:rotate-[-6deg]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path
            d="M12 2.5c-3.9 0-7 3-7 6.8C5 14.4 12 21 12 21s7-6.6 7-11.7c0-3.8-3.1-6.8-7-6.8Z"
            fill="#fff"
          />
          <circle cx="12" cy="9.4" r="2.6" fill="#067e74" />
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight text-ink">itinera</span>
    </Link>
  );
}
