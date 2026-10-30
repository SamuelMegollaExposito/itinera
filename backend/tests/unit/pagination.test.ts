import { describe, expect, it } from 'vitest';
import { cursorWhere, decodeCursor, encodeCursor, toPage } from '../../src/shared/http/pagination';
import { BadRequestError } from '../../src/shared/errors/app-error';

describe('cursor pagination', () => {
  const createdAt = new Date('2026-10-20T10:00:00.000Z');

  it('round-trips a cursor', () => {
    const cursor = encodeCursor({ createdAt, id: 'abc' });
    expect(decodeCursor(cursor)).toEqual({ createdAt, id: 'abc' });
  });

  it('rejects malformed cursors with a 400 error', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow(BadRequestError);
  });

  it('builds the keyset condition (older, or same timestamp with smaller id)', () => {
    expect(cursorWhere()).toEqual({});
    expect(cursorWhere(encodeCursor({ createdAt, id: 'm' }))).toEqual({
      OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: 'm' } }],
    });
  });

  it('uses the extra row to detect a next page', () => {
    const rows = [3, 2, 1].map((n) => ({ id: `t${n}`, createdAt: new Date(n * 1000) }));
    const page = toPage(rows, 2, (row) => row.id);
    expect(page.items).toEqual(['t3', 't2']);
    expect(decodeCursor(page.nextCursor ?? '')).toEqual({ id: 't2', createdAt: new Date(2000) });

    expect(toPage(rows, 3, (row) => row.id).nextCursor).toBeNull();
  });
});
