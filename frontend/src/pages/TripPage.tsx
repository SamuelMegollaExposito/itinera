import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  GitFork,
  Globe2,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  PiggyBank,
  Route,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { TripView } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { BudgetDashboard } from '@/components/budget/BudgetDashboard';
import { ItineraryBuilder } from '@/components/itinerary/ItineraryBuilder';
import { CollaboratorsPanel } from '@/components/social/CollaboratorsPanel';
import { CommentsPanel } from '@/components/social/CommentsPanel';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useFavoriteToggle, useLikeToggle } from '@/hooks/useSocialActions';
import { cn } from '@/lib/cn';
import { sizedImage } from '@/lib/constants';
import { formatCount, formatDate, formatDuration, formatMoney } from '@/lib/format';
import { NotFoundPage } from './NotFoundPage';

type Tab = 'itinerary' | 'budget' | 'comments' | 'people';

/** @description Hero header: cover, title, author, key facts and the trip actions. */
function TripHeader({ trip }: { trip: TripView }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const like = useLikeToggle(trip.id, trip.viewer.liked, trip.likesCount);
  const favorite = useFavoriteToggle(trip.id, trip.viewer.favorited);
  const isOwner = trip.viewer.role === 'OWNER';

  const fork = useMutation({
    mutationFn: () => endpoints.forkTrip(trip.id),
    onSuccess: (copy) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips });
      navigate(`/trips/${copy.id}`);
    },
  });
  const visibility = useMutation({
    mutationFn: () =>
      endpoints.updateTrip(trip.id, {
        visibility: trip.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC',
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.trip(trip.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.feeds });
    },
  });
  const remove = useMutation({
    mutationFn: () => endpoints.deleteTrip(trip.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips });
      navigate('/trips');
    },
  });

  const facts = [
    {
      icon: CalendarDays,
      text:
        formatDuration(trip.durationDays) +
        (trip.startDate ? ` · from ${formatDate(trip.startDate)}` : ''),
    },
    {
      icon: PiggyBank,
      text: `${formatMoney(trip.estimatedTotal, trip.currency)} of ${formatMoney(trip.targetBudget, trip.currency)}`,
    },
    {
      icon: trip.visibility === 'PUBLIC' ? Globe2 : Lock,
      text: trip.visibility === 'PUBLIC' ? 'Public' : 'Private',
    },
  ];

  return (
    <header className="relative">
      <div className="relative h-[300px] overflow-hidden sm:h-[380px]">
        <img
          src={sizedImage(trip.coverImageUrl, 1800)}
          alt=""
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
        <div className="absolute inset-x-0 top-0 mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <Button variant="inverse" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-6 text-white sm:px-6">
          <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white/90">
            <MapPin className="h-4 w-4" /> {trip.destination}, {trip.country}
          </p>
          <h1 className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            {trip.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link
              to={`/u/${trip.owner.username}`}
              className="inline-flex items-center gap-2 font-semibold hover:underline"
            >
              <Avatar name={trip.owner.displayName} src={trip.owner.avatarUrl} size="sm" />
              {trip.owner.displayName}
            </Link>
            {facts.map((fact) => (
              <span key={fact.text} className="inline-flex items-center gap-1.5 text-white/90">
                <fact.icon className="h-4 w-4" /> {fact.text}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="-mt-px flex flex-col gap-4 border-b border-line py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            {trip.forkedFrom && (
              <p className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
                <GitFork className="h-4 w-4 text-brand-700 dark:text-brand-400" /> Forked from{' '}
                <Link
                  to={`/trips/${trip.forkedFrom.id}`}
                  className="font-semibold text-ink hover:underline"
                >
                  {trip.forkedFrom.title}
                </Link>
                {trip.originalAuthor && (
                  <>
                    {' '}
                    · original by{' '}
                    <Link
                      to={`/u/${trip.originalAuthor.username}`}
                      className="font-semibold text-ink hover:underline"
                    >
                      {trip.originalAuthor.displayName}
                    </Link>
                  </>
                )}
              </p>
            )}
            {trip.summary && <p className="max-w-3xl text-ink-soft">{trip.summary}</p>}
            {trip.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {trip.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/?tag=${encodeURIComponent(tag)}`}
                    className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-soft hover:bg-brand-50 hover:text-brand-800 dark:hover:text-brand-400"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant={like.liked ? 'primary' : 'secondary'}
              onClick={like.toggle}
              aria-pressed={like.liked}
              className={cn(like.liked && 'bg-coral-500 hover:bg-coral-600')}
            >
              <Heart className={cn('h-4 w-4', like.liked && 'fill-current')} />{' '}
              {formatCount(like.count)}
            </Button>
            <Button
              variant="secondary"
              onClick={favorite.toggle}
              aria-pressed={favorite.favorited}
              aria-label="Save trip"
            >
              <Bookmark
                className={cn(
                  'h-4 w-4',
                  favorite.favorited && 'fill-brand-700 text-brand-700 dark:text-brand-400',
                )}
              />
              {favorite.favorited ? 'Saved' : 'Save'}
            </Button>
            {!isOwner && (
              <Button
                onClick={() => (user ? fork.mutate() : navigate('/login'))}
                loading={fork.isPending}
                title="Copy this itinerary into your trips"
              >
                <GitFork className="h-4 w-4" /> Fork trip · {formatCount(trip.forksCount)}
              </Button>
            )}
            {trip.viewer.canManage && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => visibility.mutate()}
                  loading={visibility.isPending}
                >
                  {trip.visibility === 'PUBLIC' ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Globe2 className="h-4 w-4" />
                  )}
                  {trip.visibility === 'PUBLIC' ? 'Make private' : 'Publish'}
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  aria-label="Delete trip"
                  title="Delete trip"
                  loading={remove.isPending}
                  onClick={() =>
                    window.confirm('Delete this trip permanently? This cannot be undone.') &&
                    remove.mutate()
                  }
                >
                  {!remove.isPending && <Trash2 className="h-4 w-4" />}
                </Button>
              </>
            )}
          </div>
        </div>
        {fork.error && (
          <p className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-300">
            {fork.error.message}
          </p>
        )}
      </div>
    </header>
  );
}

function TripPageSkeleton() {
  return (
    <div>
      <Skeleton className="h-[300px] rounded-none sm:h-[380px]" />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
        <Skeleton className="h-[420px] rounded-3xl" />
      </div>
    </div>
  );
}

/** @description Trip detail page: header + tabs (itinerary, budget, comments, people). */
export default function TripPage() {
  const { tripId = '' } = useParams();
  const [tab, setTab] = useState<Tab>('itinerary');
  const {
    data: trip,
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.trip(tripId),
    queryFn: () => endpoints.trip(tripId),
  });

  if (isLoading) return <TripPageSkeleton />;
  if (error instanceof ApiError && error.status === 404)
    return (
      <NotFoundPage
        title="Trip not found"
        description="It may have been deleted, or it is private."
      />
    );
  if (!trip)
    return (
      <NotFoundPage
        title="Could not load this trip"
        description={(error as Error | null)?.message}
      />
    );

  const tabs: { id: Tab; label: string; icon: typeof Route; badge?: number }[] = [
    { id: 'itinerary', label: 'Itinerary', icon: Route },
    { id: 'budget', label: 'Budget', icon: PiggyBank },
    { id: 'comments', label: 'Comments', icon: MessageCircle, badge: trip.commentsCount },
    { id: 'people', label: 'People', icon: Users },
  ];

  return (
    <div>
      <TripHeader trip={trip} />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <nav
          className="scrollbar-none sticky top-16 z-[450] -mx-4 mb-6 flex gap-1 overflow-x-auto bg-surface/90 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0"
          role="tablist"
          aria-label="Trip sections"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition',
                tab === item.id
                  ? 'bg-ink text-card shadow-sm'
                  : 'text-ink-soft hover:bg-card hover:text-ink',
              )}
            >
              <item.icon className="h-4 w-4" /> {item.label}
              {item.badge ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px]',
                    tab === item.id ? 'bg-white/20' : 'bg-line',
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
        <div role="tabpanel" className="animate-fade-up">
          {tab === 'itinerary' && <ItineraryBuilder trip={trip} />}
          {tab === 'budget' && <BudgetDashboard tripId={trip.id} />}
          {tab === 'comments' && <CommentsPanel tripId={trip.id} />}
          {tab === 'people' && <CollaboratorsPanel trip={trip} />}
        </div>
      </div>
    </div>
  );
}
