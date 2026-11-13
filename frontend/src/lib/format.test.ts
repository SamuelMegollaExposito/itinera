import { describe, expect, it } from 'vitest';
import { formatCount, formatDate, formatDuration, formatMoney, initials, timeAgo } from './format';

describe('format helpers', () => {
  it('formats money with and without decimals', () => {
    expect(formatMoney(1234.5, 'EUR')).toBe('€1,235');
    expect(formatMoney(1234.5, 'EUR', { precise: true })).toBe('€1,234.50');
    expect(formatMoney(80, 'USD')).toBe('US$80');
  });

  it('formats compact counters and durations', () => {
    expect(formatCount(950)).toBe('950');
    expect(formatCount(1250)).toBe('1.3K');
    expect(formatDuration(1)).toBe('1 day');
    expect(formatDuration(4)).toBe('4 days');
  });

  it('formats dates in UTC so a DATE never shifts a day', () => {
    expect(formatDate('2026-04-12')).toBe('12 Apr 2026');
  });

  it('describes relative times', () => {
    const now = new Date('2026-10-10T12:00:00Z');
    expect(timeAgo('2026-10-10T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-10-10T09:00:00Z', now)).toBe('3h ago');
    expect(timeAgo('2026-10-08T12:00:00Z', now)).toBe('2d ago');
  });

  it('builds initials for avatar fallbacks', () => {
    expect(initials('Maya Fernandes')).toBe('MF');
    expect(initials('leo')).toBe('L');
  });
});
