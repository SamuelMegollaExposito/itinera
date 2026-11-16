import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FeedFilters as Filters } from '@/api/types';
import { cn } from '@/lib/cn';
import { BUDGET_PRESETS, DURATION_PRESETS, TAGS } from '@/lib/constants';

interface FeedFiltersProps {
  value: Filters;
  onChange: (next: Filters) => void;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition',
        active
          ? 'bg-ink text-card shadow-sm'
          : 'bg-card text-ink-soft ring-1 ring-inset ring-line hover:ring-line-strong hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

/**
 * @description Search box + filter chips for the feeds.
 * The search text is debounced (350 ms) so typing does not fire one request per key.
 */
export function FeedFilters({ value, onChange }: FeedFiltersProps) {
  const [text, setText] = useState(value.q ?? '');

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if ((value.q ?? '') !== text.trim()) onChange({ ...value, q: text.trim() || undefined });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [text, value, onChange]);

  const durationId = DURATION_PRESETS.find(
    (p) => p.minDays === value.minDays && p.maxDays === value.maxDays,
  )?.id;
  const budgetId = BUDGET_PRESETS.find(
    (p) => p.minBudget === value.minBudget && p.maxBudget === value.maxBudget,
  )?.id;
  const activeCount = [value.q, value.tag, durationId, budgetId].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted"
          aria-hidden
        />
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search destinations, countries or trips…"
          aria-label="Search trips"
          className="h-14 w-full rounded-2xl border-0 bg-card pl-12 pr-4 text-base text-ink shadow-card ring-1 ring-inset ring-line placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand-600"
        />
      </div>

      <div className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <SlidersHorizontal className="mr-1 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
        {DURATION_PRESETS.map((preset) => (
          <Chip
            key={preset.id}
            active={durationId === preset.id}
            onClick={() =>
              onChange(
                durationId === preset.id
                  ? { ...value, minDays: undefined, maxDays: undefined }
                  : { ...value, minDays: preset.minDays, maxDays: preset.maxDays },
              )
            }
          >
            {preset.label}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px shrink-0 bg-line-strong" aria-hidden />
        {BUDGET_PRESETS.map((preset) => (
          <Chip
            key={preset.id}
            active={budgetId === preset.id}
            onClick={() =>
              onChange(
                budgetId === preset.id
                  ? { ...value, minBudget: undefined, maxBudget: undefined }
                  : { ...value, minBudget: preset.minBudget, maxBudget: preset.maxBudget },
              )
            }
          >
            {preset.label}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px shrink-0 bg-line-strong" aria-hidden />
        {TAGS.map((tag) => (
          <Chip
            key={tag}
            active={value.tag === tag}
            onClick={() => onChange({ ...value, tag: value.tag === tag ? undefined : tag })}
          >
            #{tag}
          </Chip>
        ))}
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setText('');
              onChange({});
            }}
            className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-coral-600 dark:text-coral-400 hover:bg-coral-50 dark:hover:bg-coral-500/10"
          >
            <X className="h-4 w-4" /> Clear
          </button>
        )}
      </div>
    </div>
  );
}
