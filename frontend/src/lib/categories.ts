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
 * (adjacent ΔE ≥ 8 in OKLab). Some are below 3:1 contrast on white, so charts always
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
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  },
  ACCOMMODATION: {
    label: 'Accommodation',
    icon: BedDouble,
    color: '#8b5cf6',
    badge: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  },
  FOOD: {
    label: 'Food',
    icon: UtensilsCrossed,
    color: '#f59e0b',
    badge: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  },
  ACTIVITIES: {
    label: 'Activities',
    icon: Compass,
    color: '#10b981',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  },
  TRANSPORT: {
    label: 'Transport',
    icon: Bus,
    color: '#e11d48',
    badge: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as ActivityCategory[];
