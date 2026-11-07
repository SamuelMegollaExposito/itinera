import { useInfiniteQuery } from '@tanstack/react-query';
import { Bookmark, Map, Plus } from 'lucide-react';
import { useState } from 'react';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import { CreateTripModal } from '@/components/trips/CreateTripModal';
import { TripCard, TripCardSkeleton, TripGrid } from '@/components/trips/TripCard';
import type { CardTrip } from '@/components/trips/TripCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/cn';

type Tab = 'trips' | 'saved';

/** @description Trips you own or collaborate on, plus your saved (favourited) trips. */
export default function MyTripsPage() {
  const [tab, setTab] = useState<Tab>('trips');
  const [creating, setCreating] = useState(false);

  const mine = useInfiniteQuery({
    queryKey: queryKeys.myTrips,
    queryFn: ({ pageParam }) => endpoints.myTrips(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: tab === 'trips',
  });
  const saved = useInfiniteQuery({
    queryKey: queryKeys.favorites,
    queryFn: ({ pageParam }) => endpoints.favorites(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: tab === 'saved',
  });

  const active = tab === 'trips' ? mine : saved;
  const items: CardTrip[] =
    tab === 'trips'
      ? (mine.data?.pages.flatMap((page) => page.items) ?? [])
      : (saved.data?.pages.flatMap((page) => page.items) ?? []);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">My trips</h1>
          <p className="mt-1 text-ink-soft">
            Everything you are planning, sharing or saving for later.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New trip
        </Button>
      </div>

      <div className="mb-6 inline-flex rounded-xl bg-stone-200/60 p-1" role="tablist">
        {(
          [
            ['trips', 'Planning', Map],
            ['saved', 'Saved', Bookmark],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold transition',
              tab === id ? 'bg-white text-ink shadow-sm' : 'text-ink-soft hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {active.isLoading ? (
        <TripGrid>
          {Array.from({ length: 4 }, (_, i) => (
            <TripCardSkeleton key={i} />
          ))}
        </TripGrid>
      ) : items.length === 0 ? (
        tab === 'trips' ? (
          <EmptyState
            icon={Map}
            title="No trips yet"
            description="Start from scratch, or fork a trip from Explore and adapt it."
            action={<Button onClick={() => setCreating(true)}>Plan your first trip</Button>}
          />
        ) : (
          <EmptyState
            icon={Bookmark}
            title="Nothing saved yet"
            description="Tap the bookmark on any trip to keep it here for later."
          />
        )
      ) : (
        <>
          <TripGrid>
            {items.map((trip) => (
              <TripCard key={trip.id} trip={trip} />
            ))}
          </TripGrid>
          {active.hasNextPage && (
            <div className="mt-8 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => void active.fetchNextPage()}
                loading={active.isFetchingNextPage}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}
      <CreateTripModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
