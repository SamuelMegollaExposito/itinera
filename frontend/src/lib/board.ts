import type { Activity, TripDay } from '@/api/types';

/**
 * Pure state helpers for the drag & drop itinerary board (unit tested).
 *
 * The board maps each day id to its ordered activities. Day ids double as
 * droppable "containers" so an activity can be dropped into an empty day.
 */
export type Board = Record<string, Activity[]>;

/** @returns A board built from the trip's days (activities already sorted by position). */
export function toBoard(days: TripDay[]): Board {
  return Object.fromEntries(days.map((day) => [day.id, day.activities]));
}

/**
 * @description Finds the day that contains `id`.
 * @param id - Either a day id (container) or an activity id.
 * @returns The day id, or `undefined` if unknown.
 */
export function findDayId(board: Board, id: string): string | undefined {
  if (id in board) return id;
  return Object.keys(board).find((dayId) => board[dayId]?.some((activity) => activity.id === id));
}

/** @returns A copy of `list` with the element at `from` moved to `to`. */
export function arrayMove<T>(list: T[], from: number, to: number): T[] {
  const copy = list.slice();
  const [item] = copy.splice(from, 1);
  if (item !== undefined) copy.splice(to, 0, item);
  return copy;
}

/**
 * @description Moves `activeId` to where `overId` is.
 *
 * - Same day: reorders within the day.
 * - Different day: removes it from its day and inserts it before `overId`
 *   (or at the end when `overId` is the day container itself). Its `dayId` is updated.
 *
 * @returns A new board, or the same reference when nothing changes (cheap re-render check).
 */
export function moveOnBoard(board: Board, activeId: string, overId: string): Board {
  const fromDay = findDayId(board, activeId);
  const toDay = findDayId(board, overId);
  if (!fromDay || !toDay) return board;

  const source = board[fromDay] ?? [];
  const fromIndex = source.findIndex((a) => a.id === activeId);
  if (fromIndex < 0) return board;

  if (fromDay === toDay) {
    const toIndex = overId === toDay ? source.length - 1 : source.findIndex((a) => a.id === overId);
    if (toIndex < 0 || toIndex === fromIndex) return board;
    return { ...board, [fromDay]: arrayMove(source, fromIndex, toIndex) };
  }

  const moving = { ...source[fromIndex]!, dayId: toDay };
  const target = (board[toDay] ?? []).slice();
  const overIndex = target.findIndex((a) => a.id === overId);
  target.splice(overIndex < 0 ? target.length : overIndex, 0, moving);
  return {
    ...board,
    [fromDay]: source.filter((a) => a.id !== activeId),
    [toDay]: target,
  };
}

/**
 * @description Describes what changed between the board before a drag and after it,
 * i.e. which API call must persist the drop.
 */
export type DropResult =
  | { type: 'none' }
  | { type: 'reorder'; dayId: string; activityIds: string[] }
  | { type: 'move'; activityId: string; targetDayId: string; position: number };

export function describeDrop(before: Board, after: Board, activityId: string): DropResult {
  const fromDay = findDayId(before, activityId);
  const toDay = findDayId(after, activityId);
  if (!fromDay || !toDay) return { type: 'none' };

  const afterIds = (after[toDay] ?? []).map((a) => a.id);
  if (fromDay !== toDay) {
    return { type: 'move', activityId, targetDayId: toDay, position: afterIds.indexOf(activityId) };
  }
  const beforeIds = (before[fromDay] ?? []).map((a) => a.id);
  const changed = beforeIds.some((id, index) => id !== afterIds[index]);
  return changed ? { type: 'reorder', dayId: toDay, activityIds: afterIds } : { type: 'none' };
}

/** @returns Sum of a numeric field across activities, in cents-safe arithmetic. */
export function sumCosts(activities: Activity[], field: 'estimatedCost' | 'actualCost'): number {
  const cents = activities.reduce((total, a) => total + Math.round((a[field] ?? 0) * 100), 0);
  return cents / 100;
}
