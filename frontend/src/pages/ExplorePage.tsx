import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Compass, Flame, Loader2, SearchX, Users } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { FeedFilters as Filters } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { FeedFilters } from '@/components/trips/FeedFilters';
import { TripCard, TripCardSkeleton, TripGrid } from '@/components/trips/TripCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { sizedImage } from '@/lib/constants';
import { formatDuration, formatMoney } from '@/lib/format';

const NUMERIC_KEYS = ['minDays', 'maxDays', 'minBudget', 'maxBudget'] as const;

/**
 * @description Filters live in the URL (`?q=japan&maxBudget=800`): they survive reloads,
 * can be shared as links and work with the browser's back button.
 */
function useUrlFilters(): [Filters, (next: Filters) => void] {
  const [params, setParams] = useSearchParams();
  const filters = useMemo<Filters>(() => {
    const result: Filters = {};
    const q = params.get('q');
    const tag = params.get('tag');
    if (q) result.q = q;
    if (tag) result.tag = tag;
    for (const key of NUMERIC_KEYS) {
      const raw = params.get(key);
      if (raw !== null && raw !== '' && !Number.isNaN(Number(raw))) result[key] = Number(raw);
    }
    return result;
  }, [params]);

  const setFilters = useCallback(
    (next: Filters) => {
      const entries = Object.entries(next).filter(([, v]) => v !== undefined && v !== '');
      setParams(new URLSearchParams(entries.map(([k, v]) => [k, String(v)])), { replace: true });
    },
    [setParams],
  );
  return [filters, setFilters];
}

/** @description "Trending" strip with the most liked public trips. */
function PopularStrip() {
  const { data, isLoading } = useQuery({ queryKey: queryKeys.popular, queryFn: endpoints.popular });
  if (!isLoading && !data?.items.length) return null;

  return (
    <section className="mb-12" aria-labelledby="popular-heading">
      <div className="mb-4 flex items-center gap-2">
        <Flame className="h-5 w-5 text-coral-500" aria-hidden />
        <h2 id="popular-heading" className="text-lg font-extrabold text-ink">
          Trending this week
        </h2>
      </div>
      <div className="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-44 w-72 shrink-0 rounded-3xl" />
            ))
          : data?.items.map((trip, index) => (
              <Link
                key={trip.id}
                to={`/trips/${trip.id}`}
                className="group relative h-44 w-72 shrink-0 snap-start overflow-hidden rounded-3xl shadow-card"
              >
                <img
                  src={sizedImage(trip.coverImageUrl, 600)}
                  alt=""
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-card/90 px-2.5 py-0.5 text-xs font-extrabold text-ink">
                  #{index + 1}
                </span>
                <div className="absolute inset-x-4 bottom-3 text-white">
                  <p className="line-clamp-1 font-bold">{trip.title}</p>
                  <p className="text-xs text-white/80">
                    {trip.destination} · {formatDuration(trip.durationDays)} ·{' '}
                    {formatMoney(trip.estimatedTotal, trip.currency)}
                  </p>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}

/**
 * @description Explore feed (public trips) or Following feed (people you follow),
 * with URL-synced filters and cursor-based "load more" pagination.
 */
export function ExplorePage({ feed = 'explore' }: { feed?: 'explore' | 'following' }) {
  const { user } = useAuth();
  const [filters, setFilters] = useUrlFilters();
  const isFiltered = Object.keys(filters).length > 0;

  const query = useInfiniteQuery({
    queryKey: queryKeys.feed(feed, filters),
    queryFn: ({ pageParam }) =>
      feed === 'explore'
        ? endpoints.explore(filters, pageParam)
        : endpoints.following(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const trips = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
      <header className="mb-8 max-w-3xl animate-fade-up">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-800 dark:text-brand-400">
          {feed === 'explore' ? (
            <Compass className="h-3.5 w-3.5" />
          ) : (
            <Users className="h-3.5 w-3.5" />
          )}
          {feed === 'explore' ? 'Explore' : 'Following'}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
          {feed === 'explore' ? (
            <>
              Real itineraries,{' '}
              <span className="text-brand-700 dark:text-brand-400">real budgets.</span>
            </>
          ) : (
            'Fresh plans from people you follow'
          )}
        </h1>
        <p className="mt-3 text-base text-ink-soft sm:text-lg">
          {feed === 'explore'
            ? 'Find a trip you love, fork it in one click and make it yours.'
            : 'New trips published by the travellers you follow, newest first.'}
        </p>
      </header>

      <div className="mb-10">
        <FeedFilters value={filters} onChange={setFilters} />
      </div>

      {feed === 'explore' && !isFiltered && <PopularStrip />}

      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-lg font-extrabold text-ink">
          {isFiltered
            ? 'Matching trips'
            : feed === 'explore'
              ? 'Latest trips'
              : 'From your network'}
        </h2>
      </div>

      {query.isLoading ? (
        <TripGrid>
          {Array.from({ length: 8 }, (_, i) => (
            <TripCardSkeleton key={i} />
          ))}
        </TripGrid>
      ) : query.isError ? (
        <EmptyState
          icon={SearchX}
          title="We could not load the feed"
          description={(query.error as Error).message}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      ) : trips.length === 0 ? (
        feed === 'following' && !isFiltered ? (
          <EmptyState
            icon={Users}
            title="Your feed is quiet"
            description="Follow a few travellers from Explore and their new trips will show up here."
            action={
              <Link to="/">
                <Button>Explore trips</Button>
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={SearchX}
            title="No trips match those filters"
            description="Try a wider budget, a different duration or another search term."
            action={
              <Button variant="secondary" onClick={() => setFilters({})}>
                Clear filters
              </Button>
            }
          />
        )
      ) : (
        <>
          <TripGrid>
            {trips.map((trip, index) => (
              <TripCard
                key={trip.id}
                trip={trip}
                priority={index < 4}
                className="animate-fade-up"
              />
            ))}
          </TripGrid>
          <div className="mt-10 flex justify-center">
            {query.hasNextPage ? (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => void query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                Load more trips
              </Button>
            ) : (
              <p className="text-sm text-ink-muted">
                {query.isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "You've seen it all ✈️"
                )}
              </p>
            )}
          </div>
        </>
      )}

      {!user && feed === 'explore' && (
        <section className="relative mt-16 overflow-hidden rounded-3xl bg-brand-900 px-6 py-12 text-white sm:px-12">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-600/40 blur-3xl" />
          <div className="relative max-w-xl">
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Plan your next trip with friends
            </h2>
            <p className="mt-2 text-white/75">
              Drag-and-drop itineraries, a live map and a budget that warns you before you
              overspend.
            </p>
            <div className="mt-6 flex gap-3">
              <Link to="/register">
                <Button variant="inverse" size="lg">
                  Create a free account
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
