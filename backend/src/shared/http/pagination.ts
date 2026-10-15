import { z } from 'zod';
import { BadRequestError } from '../errors/app-error';

/** Query parameters accepted by every cursor-paginated endpoint. */
export const paginationQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

/** Decoded position of the last item of a page. */
export interface CursorPosition {
  createdAt: Date;
  id: string;
}

/** A page of results plus the opaque cursor of the next page (`null` at the end). */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * @description Encodes the position of an item as an opaque, URL-safe cursor.
 * @param item - Last item of the current page.
 * @returns base64url(JSON) string.
 */
export function encodeCursor(item: { createdAt: Date | string; id: string }): string {
  const createdAt =
    typeof item.createdAt === 'string' ? item.createdAt : item.createdAt.toISOString();
  return Buffer.from(JSON.stringify({ c: createdAt, i: item.id })).toString('base64url');
}

/**
 * @description Decodes a cursor produced by {@link encodeCursor}.
 * @param cursor - Opaque cursor from the client.
 * @returns The decoded position.
 * @throws {BadRequestError} When the cursor is malformed or tampered with.
 */
export function decodeCursor(cursor: string): CursorPosition {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      c?: unknown;
      i?: unknown;
    };
    const createdAt = new Date(String(parsed.c));
    if (typeof parsed.i !== 'string' || Number.isNaN(createdAt.getTime())) throw new Error();
    return { createdAt, id: parsed.i };
  } catch {
    throw new BadRequestError('Invalid cursor');
  }
}

/**
 * @description Builds the keyset ("seek") condition for `ORDER BY created_at DESC, id DESC`:
 * rows strictly *after* the cursor are older, or equally old with a smaller id.
 * Unlike OFFSET, the cost does not grow with the page number and rows inserted
 * meanwhile never cause duplicates or gaps.
 * @param cursor - Optional opaque cursor.
 * @returns A Prisma `where` fragment (empty object for the first page).
 */
export function cursorWhere(cursor?: string): {
  OR?: ({ createdAt: { lt: Date } } | { createdAt: Date; id: { lt: string } })[];
} {
  if (!cursor) return {};
  const { createdAt, id } = decodeCursor(cursor);
  return { OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: id } }] };
}

/** Sort order that matches {@link cursorWhere}. */
export const newestFirst = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

/**
 * @description Turns `limit + 1` fetched rows into a page. Fetching one extra row
 * tells us whether another page exists without a separate COUNT query.
 * @param rows - Rows fetched with `take: limit + 1`.
 * @param limit - Requested page size.
 * @param map - Row → DTO mapper.
 * @returns The page.
 */
export function toPage<R extends { createdAt: Date; id: string }, T>(
  rows: R[],
  limit: number,
  map: (row: R) => T,
): Page<T> {
  const hasMore = rows.length > limit;
  const visible = hasMore ? rows.slice(0, limit) : rows;
  const last = visible[visible.length - 1];
  return { items: visible.map(map), nextCursor: hasMore && last ? encodeCursor(last) : null };
}
