import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Clock, GripVertical, MapPin, Pencil, Trash2 } from 'lucide-react';
import type { Activity } from '@/api/types';
import { CATEGORY_META } from '@/lib/categories';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';

interface ActivityCardProps {
  activity: Activity;
  index: number;
  currency: string;
  canEdit: boolean;
  highlighted: boolean;
  onHover: (id: string | null) => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  /** Rendered inside the DragOverlay (the floating copy under the cursor). */
  overlay?: boolean;
}

/** @description Presentational card; used both in the list and in the drag overlay. */
export function ActivityCardBody({
  activity,
  index,
  currency,
  canEdit,
  highlighted,
  onEdit,
  onDelete,
  overlay,
  handle,
}: Omit<ActivityCardProps, 'onHover'> & { handle?: React.ReactNode }) {
  const meta = CATEGORY_META[activity.category];
  const overActual = activity.actualCost !== null && activity.actualCost > activity.estimatedCost;

  return (
    <div
      className={cn(
        'group/card flex items-stretch gap-3 rounded-2xl bg-card p-3 ring-1 transition',
        highlighted ? 'ring-2 ring-brand-500 shadow-card' : 'ring-line/80 hover:ring-line-strong',
        overlay && 'rotate-[1.5deg] shadow-lift ring-2 ring-brand-500',
      )}
    >
      {handle}
      <div className="flex w-7 shrink-0 flex-col items-center gap-1 pt-0.5">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold text-white"
          style={{ background: meta.color }}
        >
          {index + 1}
        </span>
        <span className="w-px flex-1 bg-line" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-bold text-ink">{activity.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold ring-1 ring-inset',
                  meta.badge,
                )}
              >
                <meta.icon className="h-3 w-3" aria-hidden /> {meta.label}
              </span>
              {activity.startTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  {activity.startTime}
                  {activity.endTime && `–${activity.endTime}`}
                </span>
              )}
              {activity.locationName && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{activity.locationName}</span>
                </span>
              )}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-extrabold text-ink">
              {formatMoney(activity.estimatedCost, currency)}
            </p>
            {activity.actualCost !== null && (
              <p
                className={cn(
                  'text-[11px] font-semibold',
                  overActual
                    ? 'text-rose-600 dark:text-rose-300'
                    : 'text-emerald-600 dark:text-emerald-300',
                )}
              >
                spent {formatMoney(activity.actualCost, currency)}
              </p>
            )}
          </div>
        </div>
        {activity.notes && (
          <p className="mt-2 line-clamp-2 text-xs text-ink-muted">{activity.notes}</p>
        )}
        {canEdit && !overlay && (
          <div className="mt-2 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover/card:opacity-100 sm:group-focus-within/card:opacity-100">
            <button
              type="button"
              onClick={() => onEdit(activity)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-ink-soft hover:bg-subtle hover:text-ink"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(activity)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-ink-soft hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * @description Sortable activity. `useSortable` gives the drag listeners and the
 * CSS transform that animates neighbours out of the way while dragging.
 * Only the grip handle starts a drag, so text stays selectable and buttons clickable.
 */
export function ActivityCard(props: ActivityCardProps) {
  const { activity, canEdit, onHover } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: activity.id, disabled: !canEdit });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('list-none', isDragging && 'opacity-40')}
      onMouseEnter={() => onHover(activity.id)}
      onMouseLeave={() => onHover(null)}
      id={`activity-${activity.id}`}
    >
      <ActivityCardBody
        {...props}
        handle={
          canEdit ? (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              className="-ml-1 flex w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-line-strong hover:bg-subtle hover:text-ink-soft active:cursor-grabbing"
              aria-label={`Drag ${activity.title}`}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          ) : undefined
        }
      />
    </li>
  );
}
