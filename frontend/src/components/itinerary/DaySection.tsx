import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Activity, TripDay } from '@/api/types';
import { sumCosts } from '@/lib/board';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { ActivityCard } from './ActivityCard';

interface DaySectionProps {
  day: TripDay;
  activities: Activity[];
  dayLabel: string;
  currency: string;
  canEdit: boolean;
  selected: boolean;
  highlightedId: string | null;
  onSelect: () => void;
  onHover: (id: string | null) => void;
  onAdd: () => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onDeleteDay: () => void;
}

/**
 * @description One day of the itinerary: header with totals, and a sortable,
 * droppable list. `useDroppable` with the day id lets users drop into an empty day.
 */
export function DaySection(props: DaySectionProps) {
  const { day, activities, currency, canEdit, selected } = props;
  const { setNodeRef, isOver } = useDroppable({ id: day.id, disabled: !canEdit });
  const [menuOpen, setMenuOpen] = useState(false);
  const total = sumCosts(activities, 'estimatedCost');

  return (
    <section
      className={cn(
        'scroll-mt-24 rounded-3xl p-4 transition sm:p-5',
        selected ? 'bg-card shadow-card ring-1 ring-brand-200' : 'bg-card/60 ring-1 ring-line/70',
      )}
      aria-labelledby={`day-${day.id}`}
      id={`day-section-${day.id}`}
    >
      <header className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={props.onSelect}
          className={cn(
            'flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl text-center leading-none transition',
            selected ? 'bg-brand-700 text-white' : 'bg-subtle text-ink hover:bg-brand-50',
          )}
          aria-label={`Show day ${day.dayNumber} on the map`}
        >
          <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">Day</span>
          <span className="text-lg font-extrabold">{day.dayNumber}</span>
        </button>
        <div className="min-w-0 flex-1">
          <h3 id={`day-${day.id}`} className="truncate font-extrabold text-ink">
            {day.title}
          </h3>
          <p className="text-xs font-medium text-ink-muted">
            {props.dayLabel} · {activities.length} {activities.length === 1 ? 'stop' : 'stops'} ·{' '}
            {formatMoney(total, currency)}
          </p>
        </div>
        {canEdit && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="rounded-lg p-2 text-ink-muted hover:bg-subtle hover:text-ink"
              aria-label="Day options"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden
                />
                <div className="absolute right-0 z-20 mt-1 w-44 rounded-xl bg-card p-1 shadow-lift ring-1 ring-line">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      props.onDeleteDay();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" /> Delete day
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <ol
          ref={setNodeRef}
          className={cn(
            'min-h-[64px] space-y-2 rounded-2xl transition',
            isOver &&
              activities.length === 0 &&
              'bg-brand-50 outline-dashed outline-2 outline-brand-300',
          )}
        >
          {activities.map((activity, index) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              index={index}
              currency={currency}
              canEdit={canEdit}
              highlighted={props.highlightedId === activity.id}
              onHover={props.onHover}
              onEdit={props.onEdit}
              onDelete={props.onDelete}
            />
          ))}
          {activities.length === 0 && (
            <li className="flex h-16 list-none items-center justify-center rounded-2xl border border-dashed border-line-strong text-sm text-ink-muted">
              {canEdit ? 'Drop an activity here or add one' : 'Free day — nothing planned'}
            </li>
          )}
        </ol>
      </SortableContext>

      {canEdit && (
        <button
          type="button"
          onClick={props.onAdd}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold text-brand-700 dark:text-brand-400 transition hover:bg-brand-50"
        >
          <Plus className="h-4 w-4" /> Add activity
        </button>
      )}
    </section>
  );
}
