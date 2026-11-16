import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type {
  CollisionDetection,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Map as MapIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { Activity, ActivityInput, TripView } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { describeDrop, findDayId, moveOnBoard, toBoard } from '@/lib/board';
import type { Board } from '@/lib/board';
import { cn } from '@/lib/cn';
import { ActivityCardBody } from './ActivityCard';
import { ActivityFormModal } from './ActivityFormModal';
import { DaySection } from './DaySection';
import { TripMap } from './TripMap';

interface Editing {
  dayId: string;
  activity: Activity | null;
  near?: { lat: number; lng: number };
}

/**
 * Collision strategy for several sortable lists: prefer what is under the pointer
 * (intuitive for users), fall back to the closest corners when the pointer is
 * between lists (e.g. over the gap between two days, or with the keyboard sensor).
 */
const collisionDetection: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args);
  return underPointer.length > 0 ? underPointer : closestCorners(args);
};

/**
 * Re-measure droppables continuously while dragging: moving a card to another day
 * changes the height of both lists, and stale rectangles would send the card back.
 */
const measuring = { droppable: { strategy: MeasuringStrategy.Always } };

/** @returns `Mon 12 May` for day N of a trip starting at `startDate`, else `Day N`. */
function dayLabel(startDate: string | null, dayNumber: number): string {
  if (!startDate) return `Day ${dayNumber}`;
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + dayNumber - 1);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * @description The Itinerary Builder: days and activities on the left (drag & drop
 * within and across days), and a sticky map of the selected day on the right.
 *
 * Drag flow:
 * 1. `onDragStart` snapshots the board.
 * 2. `onDragOver` moves the card between days live, so the list opens a gap where it will land.
 * 3. `onDragEnd` applies the final position, compares it with the snapshot
 *    ({@link describeDrop}) and calls `PUT .../order` (same day) or `POST .../move` (other day).
 * The UI updates optimistically; on error the server state is restored.
 */
export function ItineraryBuilder({ trip }: { trip: TripView }) {
  const queryClient = useQueryClient();
  const canEdit = trip.viewer.canEdit;
  const [board, setBoard] = useState<Board>(() => toBoard(trip.days));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedDayId, setSelectedDayId] = useState<string | 'all'>(trip.days[0]?.id ?? 'all');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const snapshot = useRef<Board | null>(null);
  // Latest board for event handlers: drag events can fire faster than React re-renders.
  const boardRef = useRef(board);
  boardRef.current = board;

  // Server data is the source of truth: resync after every refetch (but never mid-drag).
  useEffect(() => {
    if (!snapshot.current) setBoard(toBoard(trip.days));
  }, [trip.days]);
  useEffect(() => {
    if (selectedDayId !== 'all' && !trip.days.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(trip.days[0]?.id ?? 'all');
    }
  }, [trip.days, selectedDayId]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.trip(trip.id) });
  };
  const onError = (err: Error) => {
    setError(err.message);
    setBoard(toBoard(trip.days));
  };

  const persistDrop = useMutation({
    mutationFn: async (drop: ReturnType<typeof describeDrop>) => {
      if (drop.type === 'reorder')
        await endpoints.reorderActivities(trip.id, drop.dayId, drop.activityIds);
      if (drop.type === 'move')
        await endpoints.moveActivity(trip.id, drop.activityId, drop.targetDayId, drop.position);
    },
    onSuccess: refresh,
    onError,
  });
  const saveActivity = useMutation({
    mutationFn: ({
      dayId,
      activity,
      input,
    }: {
      dayId: string;
      activity: Activity | null;
      input: ActivityInput;
    }) =>
      activity
        ? endpoints.updateActivity(trip.id, activity.id, input)
        : endpoints.addActivity(trip.id, dayId, input),
    onSuccess: refresh,
  });
  const deleteActivity = useMutation({
    mutationFn: (activity: Activity) => endpoints.deleteActivity(trip.id, activity.id),
    onMutate: (activity) =>
      setBoard((current) => ({
        ...current,
        [activity.dayId]: (current[activity.dayId] ?? []).filter((a) => a.id !== activity.id),
      })),
    onSuccess: refresh,
    onError,
  });
  const addDay = useMutation({
    mutationFn: () => endpoints.addDay(trip.id, `Day ${trip.days.length + 1}`),
    onSuccess: (day) => {
      setSelectedDayId(day.id);
      refresh();
    },
    onError,
  });
  const deleteDay = useMutation({
    mutationFn: (dayId: string) => endpoints.deleteDay(trip.id, dayId),
    onSuccess: refresh,
    onError,
  });

  // Pointer for mouse, Touch with a short press delay so scrolling still works on phones,
  // Keyboard for accessibility (Space to lift, arrows to move, Space to drop).
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    snapshot.current = board;
    setActiveId(String(active.id));
    setError(null);
  };
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    // Only cross-day moves are applied live; same-day sorting is animated by dnd-kit itself.
    setBoard((current) => {
      const fromDay = findDayId(current, String(active.id));
      const toDay = findDayId(current, String(over.id));
      if (!fromDay || !toDay || fromDay === toDay) return current;
      const next = moveOnBoard(current, String(active.id), String(over.id));
      boardRef.current = next;
      return next;
    });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const before = snapshot.current;
    snapshot.current = null;
    setActiveId(null);
    if (!before || !over) {
      if (before) setBoard(before);
      return;
    }
    const after = moveOnBoard(boardRef.current, String(active.id), String(over.id));
    setBoard(after);
    const drop = describeDrop(before, after, String(active.id));
    if (drop.type !== 'none') persistDrop.mutate(drop);
  };

  const visibleActivities = useMemo(
    () =>
      selectedDayId === 'all'
        ? trip.days.flatMap((day) => board[day.id] ?? [])
        : (board[selectedDayId] ?? []),
    [board, selectedDayId, trip.days],
  );
  const activeActivity = activeId
    ? Object.values(board)
        .flat()
        .find((a) => a.id === activeId)
    : undefined;

  const openCreate = (dayId: string) => {
    const dayActivities = board[dayId] ?? [];
    const reference = dayActivities.at(-1) ?? Object.values(board).flat()[0];
    setEditing({
      dayId,
      activity: null,
      near: reference ? { lat: reference.latitude, lng: reference.longitude } : undefined,
    });
  };

  const selectFromMap = (activityId: string) => {
    setHighlightedId(activityId);
    document
      .getElementById(`activity-${activityId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="order-2 space-y-4 lg:order-1">
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-2xl bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
            <button className="font-bold" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          measuring={measuring}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            if (snapshot.current) setBoard(snapshot.current);
            snapshot.current = null;
            setActiveId(null);
          }}
        >
          {trip.days.map((day) => (
            <DaySection
              key={day.id}
              day={day}
              activities={board[day.id] ?? []}
              dayLabel={dayLabel(trip.startDate, day.dayNumber)}
              currency={trip.currency}
              canEdit={canEdit}
              selected={selectedDayId === day.id}
              highlightedId={highlightedId}
              onSelect={() => setSelectedDayId(day.id)}
              onHover={setHighlightedId}
              onAdd={() => openCreate(day.id)}
              onEdit={(activity) => setEditing({ dayId: activity.dayId, activity })}
              onDelete={(activity) => {
                if (window.confirm(`Remove “${activity.title}” from the itinerary?`))
                  deleteActivity.mutate(activity);
              }}
              onDeleteDay={() => {
                if (window.confirm(`Delete day ${day.dayNumber} and all its activities?`))
                  deleteDay.mutate(day.id);
              }}
            />
          ))}
          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
            {activeActivity && (
              <ActivityCardBody
                activity={activeActivity}
                index={(board[activeActivity.dayId] ?? []).findIndex(
                  (a) => a.id === activeActivity.id,
                )}
                currency={trip.currency}
                canEdit={canEdit}
                highlighted
                onEdit={() => undefined}
                onDelete={() => undefined}
                overlay
              />
            )}
          </DragOverlay>
        </DndContext>

        {trip.days.length === 0 && (
          <p className="rounded-3xl border border-dashed border-line-strong p-8 text-center text-ink-muted">
            This trip has no days yet.
          </p>
        )}
        {canEdit && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => addDay.mutate()}
            loading={addDay.isPending}
          >
            <CalendarPlus className="h-4 w-4" /> Add a day
          </Button>
        )}
      </div>

      <aside className="order-1 lg:order-2">
        <div className="lg:sticky lg:top-20">
          <div className="scrollbar-none mb-3 flex gap-1.5 overflow-x-auto">
            <button
              onClick={() => setSelectedDayId('all')}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition',
                selectedDayId === 'all'
                  ? 'bg-ink text-card'
                  : 'bg-card text-ink-soft ring-1 ring-line',
              )}
            >
              <MapIcon className="h-3.5 w-3.5" /> All days
            </button>
            {trip.days.map((day) => (
              <button
                key={day.id}
                onClick={() => {
                  setSelectedDayId(day.id);
                  document
                    .getElementById(`day-section-${day.id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition',
                  selectedDayId === day.id
                    ? 'bg-brand-700 text-white'
                    : 'bg-card text-ink-soft ring-1 ring-line',
                )}
              >
                Day {day.dayNumber}
              </button>
            ))}
          </div>
          <div className="relative h-[340px] overflow-hidden rounded-3xl shadow-card ring-1 ring-line lg:h-[calc(100vh-9.5rem)]">
            <TripMap
              activities={visibleActivities}
              highlightedId={highlightedId}
              onSelect={selectFromMap}
              showRoute={selectedDayId !== 'all'}
            />
            {visibleActivities.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center bg-card/60 backdrop-blur-[2px]">
                <p className="rounded-full bg-card px-4 py-2 text-sm font-semibold text-ink-soft shadow-card">
                  No stops on this day yet
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>

      <ActivityFormModal
        open={editing !== null}
        activity={editing?.activity ?? null}
        near={editing?.near}
        currency={trip.currency}
        onClose={() => setEditing(null)}
        onSubmit={(input) =>
          saveActivity.mutateAsync({ dayId: editing!.dayId, activity: editing!.activity, input })
        }
      />
    </div>
  );
}
