/**
 * Pure formatting helpers (unit tested). Uses the Intl APIs so numbers and dates
 * follow the conventions of each currency.
 */

const currencyFormatters = new Map<string, Intl.NumberFormat>();

/**
 * @description Formats an amount of money, e.g. `formatMoney(1234.5, 'EUR')` → `€1,235`.
 * @param amount - Amount in major units.
 * @param currency - ISO 4217 code.
 * @param options - `precise` keeps two decimals.
 */
export function formatMoney(amount: number, currency = 'EUR', options: { precise?: boolean } = {}) {
  const key = `${currency}:${options.precise ? 2 : 0}`;
  let formatter = currencyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency,
      maximumFractionDigits: options.precise ? 2 : 0,
      minimumFractionDigits: options.precise ? 2 : 0,
    });
    currencyFormatters.set(key, formatter);
  }
  return formatter.format(amount);
}

/** @returns `1.2k` style compact numbers for counters. */
export function formatCount(value: number): string {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  );
}

/** @returns `4 days` / `1 day`. */
export function formatDuration(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** @returns `12 Apr 2026` for an ISO date (YYYY-MM-DD or full ISO). */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

/** @returns `3h ago`, `2d ago`... relative to `now`. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, 'y'],
    [60 * 60 * 24 * 30, 'mo'],
    [60 * 60 * 24 * 7, 'w'],
    [60 * 60 * 24, 'd'],
    [60 * 60, 'h'],
    [60, 'm'],
  ];
  for (const [size, label] of units) {
    if (seconds >= size) return `${Math.floor(seconds / size)}${label} ago`;
  }
  return 'just now';
}

/** @returns Up to two initials for an avatar placeholder. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
