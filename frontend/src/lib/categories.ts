import { BedDouble, Bus, Compass, Plane, UtensilsCrossed } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ActivityCategory } from '@/api/types';

export interface CategoryMeta {
  label: string;
  icon: LucideIcon;
  /** Hex colour shared by badges, map pins and charts. */
  color: string;
  /** Tailwind classes for soft badges. */
  badge: string;
}

/**
 * Colours are a fixed categorical order validated for colour-vision deficiency
 * (adjacent ΔE ≥ 8 in OKLab) on both the light (#ffffff) and dark (#171a21) card surfaces. Some are below 3:1 contrast on white, so charts always
 * pair them with text labels and a table, never colour alone.
 *
 * Single source of truth for how each budget category looks across the app
 * (activity cards, map pins, budget charts).
 */
export const CATEGORY_META: Record<ActivityCategory, CategoryMeta> = {
  FLIGHTS: {
    label: 'Flights',
    icon: Plane,
    color: '#0ea5e9',
    badge: 'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-600/15',
  },
  ACCOMMODATION: {
    label: 'Accommodation',
    icon: BedDouble,
    color: '#8b5cf6',
    badge:
      'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-600/15',
  },
  FOOD: {
    label: 'Food',
    icon: UtensilsCrossed,
    color: '#d97706',
    badge: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-600/20',
  },
  ACTIVITIES: {
    label: 'Activities',
    icon: Compass,
    color: '#10b981',
    badge:
      'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-600/15',
  },
  TRANSPORT: {
    label: 'Transport',
    icon: Bus,
    color: '#e11d48',
    badge: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-600/15',
  },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as ActivityCategory[];
