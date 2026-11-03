/**
 * Static UI constants. They live outside component files so React Fast Refresh
 * can hot-reload components without a full page reload.
 */

/** Preset ranges keep the UI simple while mapping 1:1 to the API query params. */
export const DURATION_PRESETS = [
  { id: 'weekend', label: '1–3 days', minDays: 1, maxDays: 3 },
  { id: 'week', label: '4–7 days', minDays: 4, maxDays: 7 },
  { id: 'long', label: '8+ days', minDays: 8, maxDays: undefined },
] as const;

export const BUDGET_PRESETS = [
  { id: 'low', label: 'Under €800', minBudget: undefined, maxBudget: 800 },
  { id: 'mid', label: '€800–1,500', minBudget: 800, maxBudget: 1500 },
  { id: 'high', label: '€1,500+', minBudget: 1500, maxBudget: undefined },
] as const;

export const TAGS = ['city', 'food', 'nature', 'culture', 'hiking', 'history', 'weekend', 'winter'];

/** A few curated covers so users do not need to paste a URL. */
export const COVER_PRESETS = [
  'https://images.unsplash.com/photo-1488646953014-85cb44e25828',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e',
  'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b',
];

/** Demo account created by the seed script (documented in the README). */
export const DEMO_CREDENTIALS = { email: 'maya@itinera.dev', password: 'Password123!' };

/** Unsplash supports on-the-fly resizing: request only the pixels a component needs. */
export function sizedImage(url: string, width: number): string {
  if (!url.includes('images.unsplash.com')) return url;
  const base = url.split('?')[0];
  return `${base}?auto=format&fit=crop&w=${width}&q=70`;
}
