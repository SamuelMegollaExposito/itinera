import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import { useAuth } from '@/auth/useAuth';

/**
 * @description Optimistic like toggle for one trip.
 *
 * The heart flips instantly (local state) and the request runs in the background;
 * if it fails the previous state is restored. The server's `likesCount` then
 * replaces the optimistic guess. Anonymous users are sent to the login page.
 */
export function useLikeToggle(tripId: string, initialLiked: boolean, initialCount: number) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, setState] = useState({ liked: initialLiked, count: initialCount });

  // Keep in sync when fresh data arrives from the server (e.g. after a refetch).
  useEffect(
    () => setState({ liked: initialLiked, count: initialCount }),
    [initialLiked, initialCount],
  );

  const mutation = useMutation({
    mutationFn: (liked: boolean) => endpoints.setLike(tripId, liked),
    onMutate: (liked) => {
      const previous = state;
      setState({ liked, count: state.count + (liked ? 1 : -1) });
      return previous;
    },
    onError: (_error, _liked, previous) => previous && setState(previous),
    onSuccess: (result) => {
      setState({ liked: result.liked, count: result.likesCount });
      void queryClient.invalidateQueries({ queryKey: queryKeys.trip(tripId), exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.popular });
    },
  });

  const toggle = () => {
    if (!user) return navigate('/login');
    mutation.mutate(!state.liked);
  };
  return { ...state, toggle, isPending: mutation.isPending };
}

/** @description Optimistic favourite (bookmark) toggle, same pattern as {@link useLikeToggle}. */
export function useFavoriteToggle(tripId: string, initialFavorited: boolean) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [favorited, setFavorited] = useState(initialFavorited);
  useEffect(() => setFavorited(initialFavorited), [initialFavorited]);

  const mutation = useMutation({
    mutationFn: (value: boolean) => endpoints.setFavorite(tripId, value),
    onMutate: (value) => {
      setFavorited(value);
      return !value;
    },
    onError: (_error, _value, previous) => setFavorited(Boolean(previous)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      void queryClient.invalidateQueries({ queryKey: queryKeys.trip(tripId), exact: true });
    },
  });

  const toggle = () => {
    if (!user) return navigate('/login');
    mutation.mutate(!favorited);
  };
  return { favorited, toggle };
}
