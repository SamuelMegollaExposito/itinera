import { CalendarDays, GitFork, Heart, MapPin, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CollaboratorRole, TripSummary, ViewerState } from '@/api/types';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLikeToggle } from '@/hooks/useSocialActions';
import { cn } from '@/lib/cn';
import { sizedImage } from '@/lib/constants';
import { formatCount, formatDuration, formatMoney } from '@/lib/format';

/** Any trip list item: feed items carry `viewer`, "my trips" items carry `role`. */
export type CardTrip = TripSummary & { viewer?: ViewerState; role?: CollaboratorRole | null };

interface TripCardProps {
  trip: CardTrip;
  className?: string;
  /** Loads the image eagerly (above-the-fold cards). */
  priority?: boolean;
}

/**
 * @description Feed card: cover photo with badges, an optimistic like button,
 * title, author and the estimated total against the target budget.
 */
export function TripCard({ trip, className, priority = false }: TripCardProps) {
  const like = useLikeToggle(trip.id, trip.viewer?.liked ?? false, trip.likesCount);
  const author = trip.originalAuthor ?? trip.owner;

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-3xl bg-card shadow-card ring-1 ring-line/60 transition duration-300 hover:-translate-y-1 hover:shadow-lift',
        className,
      )}
    >
      <Link
        to={`/trips/${trip.id}`}
        className="absolute inset-0 z-10"
        aria-label={`Open ${trip.title}`}
      />
      <div className="relative aspect-[4/3] overflow-hidden bg-line">
        <img
          src={sizedImage(trip.coverImageUrl, 720)}
          alt=""
          loading={priority ? 'eager' : 'lazy'}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/10" />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-card/90 px-2.5 py-1 text-xs font-bold text-ink backdrop-blur">
            <CalendarDays className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" aria-hidden />
            {formatDuration(trip.durationDays)}
          </span>
          {trip.forkedFrom && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
              <GitFork className="h-3.5 w-3.5" aria-hidden /> Fork
            </span>
          )}
          {trip.role && trip.role !== 'OWNER' && (
            <span className="rounded-full bg-brand-700/90 px-2.5 py-1 text-xs font-semibold capitalize text-white">
              {trip.role.toLowerCase()}
            </span>
          )}
          {trip.visibility === 'PRIVATE' && (
            <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
              Private
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={like.toggle}
          aria-pressed={like.liked}
          aria-label={like.liked ? 'Unlike trip' : 'Like trip'}
          className={cn(
            'absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur transition active:scale-90',
            like.liked ? 'bg-coral-500 text-white' : 'bg-card/90 text-ink hover:text-coral-500',
          )}
        >
          <Heart className={cn('h-[18px] w-[18px]', like.liked && 'fill-current')} />
        </button>

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between text-white">
          <span className="inline-flex items-center gap-1 text-sm font-semibold drop-shadow">
            <MapPin className="h-4 w-4" aria-hidden />
            {trip.destination}, {trip.country}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">{trip.title}</h3>
        <div className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
          <Avatar name={author.displayName} src={author.avatarUrl} size="xs" />
          <span className="truncate">
            {trip.originalAuthor ? 'Original by ' : 'by '}
            <span className="font-semibold text-ink">{author.displayName}</span>
          </span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-subtle pt-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Est. total
            </p>
            <p className="text-base font-extrabold text-ink">
              {formatMoney(trip.estimatedTotal, trip.currency)}
              <span className="ml-1 text-xs font-medium text-ink-muted">
                / {formatMoney(trip.targetBudget, trip.currency)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold text-ink-soft">
            <span className="inline-flex items-center gap-1" title="Likes">
              <Heart className="h-3.5 w-3.5" aria-hidden /> {formatCount(like.count)}
            </span>
            <span className="inline-flex items-center gap-1" title="Forks">
              <GitFork className="h-3.5 w-3.5" aria-hidden /> {formatCount(trip.forksCount)}
            </span>
            <span className="inline-flex items-center gap-1" title="Comments">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden />{' '}
              {formatCount(trip.commentsCount)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** @description Skeleton with the exact geometry of {@link TripCard}. */
export function TripCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl bg-card shadow-card ring-1 ring-line/60">
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <div className="flex items-center gap-2 pt-1">
          <Skeleton className="h-6 w-6 rounded-full" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

/** @description Responsive grid used by every list of trips. */
export function TripGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {children}
    </div>
  );
}
