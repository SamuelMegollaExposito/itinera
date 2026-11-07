import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Heart, MapPin, Plane, UserCheck, UserPlus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import { useAuth } from '@/auth/useAuth';
import { PageLoader } from '@/components/layout/PageLoader';
import { TripCard, TripCardSkeleton, TripGrid } from '@/components/trips/TripCard';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCount, formatDate } from '@/lib/format';
import { NotFoundPage } from './NotFoundPage';

/** @description Public profile: identity, stats, follow button and published trips. */
export default function ProfilePage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const profile = useQuery({
    queryKey: queryKeys.profile(username),
    queryFn: () => endpoints.profile(username),
  });
  const trips = useInfiniteQuery({
    queryKey: queryKeys.userTrips(username),
    queryFn: ({ pageParam }) => endpoints.userTrips(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: profile.isSuccess,
  });

  const follow = useMutation({
    mutationFn: (value: boolean) => endpoints.setFollow(username, value),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(username), exact: true });
      void queryClient.invalidateQueries({ queryKey: ['feed', 'following'] });
    },
  });

  if (profile.isLoading) return <PageLoader />;
  if (profile.error instanceof ApiError && profile.error.status === 404)
    return (
      <NotFoundPage title="Traveller not found" description={`No one goes by @${username}.`} />
    );
  if (!profile.data) return <NotFoundPage title="Could not load this profile" />;

  const p = profile.data;
  const items = trips.data?.pages.flatMap((page) => page.items) ?? [];
  const stats = [
    { label: 'Trips', value: p.stats.publishedTrips, icon: Plane },
    { label: 'Followers', value: p.stats.followers, icon: UserCheck },
    { label: 'Following', value: p.stats.following, icon: UserPlus },
    { label: 'Likes', value: p.stats.likesReceived, icon: Heart },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
      <section className="relative -mx-4 mb-10 overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 px-4 pb-8 pt-12 sm:mx-0 sm:mt-8 sm:rounded-3xl sm:px-10">
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-400/30 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          <Avatar name={p.displayName} src={p.avatarUrl} size="xl" className="ring-4" />
          <div className="flex-1 text-white">
            <h1 className="text-3xl font-extrabold">{p.displayName}</h1>
            <p className="font-semibold text-brand-100">@{p.username}</p>
            {p.bio && <p className="mt-2 max-w-xl text-white/90">{p.bio}</p>}
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-brand-100">
              {p.homeCity && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" /> {p.homeCity}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-4 w-4" /> Joined {formatDate(p.joinedAt)}
              </span>
            </div>
          </div>
          {!p.viewer.isSelf && (
            <Button
              variant={p.viewer.isFollowing ? 'inverse' : 'secondary'}
              loading={follow.isPending}
              onClick={() => (user ? follow.mutate(!p.viewer.isFollowing) : navigate('/login'))}
              className="self-start sm:self-end"
            >
              {p.viewer.isFollowing ? (
                <>
                  <UserCheck className="h-4 w-4" /> Following
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Follow
                </>
              )}
            </Button>
          )}
        </div>
        <dl className="relative mt-8 grid grid-cols-4 gap-2 rounded-2xl bg-white/10 p-3 backdrop-blur sm:max-w-xl">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center text-white">
              <dd className="text-xl font-extrabold">{formatCount(stat.value)}</dd>
              <dt className="text-xs font-semibold text-brand-100">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <h2 className="mb-4 text-lg font-extrabold text-ink">
        {p.viewer.isSelf ? 'Your trips' : `Trips by ${p.displayName.split(' ')[0]}`}
      </h2>
      {trips.isLoading ? (
        <TripGrid>
          {Array.from({ length: 4 }, (_, i) => (
            <TripCardSkeleton key={i} />
          ))}
        </TripGrid>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="No published trips yet"
          description={
            p.viewer.isSelf ? 'Publish a trip to share it on your profile.' : 'Check back soon.'
          }
        />
      ) : (
        <>
          <TripGrid>
            {items.map((trip) => (
              <TripCard key={trip.id} trip={trip} />
            ))}
          </TripGrid>
          {trips.hasNextPage && (
            <div className="mt-8 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => void trips.fetchNextPage()}
                loading={trips.isFetchingNextPage}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
