import { describe, expect, it } from 'vitest';
import { activity } from '@/test/fixtures';
import { arrayMove, describeDrop, findDayId, moveOnBoard, sumCosts } from './board';
import type { Board } from './board';

const ids = (board: Board, dayId: string) => board[dayId]?.map((a) => a.id);

function sampleBoard(): Board {
  return {
    d1: [activity('a', 'd1'), activity('b', 'd1'), activity('c', 'd1')],
    d2: [activity('x', 'd2')],
    d3: [],
  };
}

describe('board helpers', () => {
  it('finds the day of an activity or a container id', () => {
    const board = sampleBoard();
    expect(findDayId(board, 'b')).toBe('d1');
    expect(findDayId(board, 'd3')).toBe('d3');
    expect(findDayId(board, 'nope')).toBeUndefined();
  });

  it('moves array items without mutating the input', () => {
    const input = [1, 2, 3, 4];
    expect(arrayMove(input, 0, 2)).toEqual([2, 3, 1, 4]);
    expect(input).toEqual([1, 2, 3, 4]);
  });

  it('reorders inside the same day', () => {
    const board = sampleBoard();
    const next = moveOnBoard(board, 'a', 'c');
    expect(ids(next, 'd1')).toEqual(['b', 'c', 'a']);
    expect(ids(board, 'd1')).toEqual(['a', 'b', 'c']);
  });

  it('moves across days before the hovered activity and updates dayId', () => {
    const next = moveOnBoard(sampleBoard(), 'b', 'x');
    expect(ids(next, 'd1')).toEqual(['a', 'c']);
    expect(ids(next, 'd2')).toEqual(['b', 'x']);
    expect(next.d2?.[0]?.dayId).toBe('d2');
  });

  it('drops into an empty day through its container id', () => {
    const next = moveOnBoard(sampleBoard(), 'c', 'd3');
    expect(ids(next, 'd3')).toEqual(['c']);
  });

  it('returns the same reference when nothing changes', () => {
    const board = sampleBoard();
    expect(moveOnBoard(board, 'a', 'a')).toBe(board);
  });

  it('describes a same-day drop as a reorder with the full id list', () => {
    const before = sampleBoard();
    const after = moveOnBoard(before, 'c', 'a');
    expect(describeDrop(before, after, 'c')).toEqual({
      type: 'reorder',
      dayId: 'd1',
      activityIds: ['c', 'a', 'b'],
    });
  });

  it('describes a cross-day drop as a move with the target position', () => {
    const before = sampleBoard();
    const after = moveOnBoard(before, 'a', 'x');
    expect(describeDrop(before, after, 'a')).toEqual({
      type: 'move',
      activityId: 'a',
      targetDayId: 'd2',
      position: 0,
    });
  });

  it('describes an unchanged board as none', () => {
    const board = sampleBoard();
    expect(describeDrop(board, board, 'a')).toEqual({ type: 'none' });
  });

  it('sums costs without floating point drift', () => {
    const list = [
      activity('a', 'd', { estimatedCost: 0.1, actualCost: 0.2 }),
      activity('b', 'd', { estimatedCost: 0.2, actualCost: null }),
    ];
    expect(sumCosts(list, 'estimatedCost')).toBe(0.3);
    expect(sumCosts(list, 'actualCost')).toBe(0.2);
  });
});
