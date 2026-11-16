import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import { useAuth } from '@/auth/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';
import { timeAgo } from '@/lib/format';

/** @description Comment thread with cursor pagination, posting and moderation. */
export function CommentsPanel({ tripId }: { tripId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');

  const comments = useInfiniteQuery({
    queryKey: queryKeys.comments(tripId),
    queryFn: ({ pageParam }) => endpoints.comments(tripId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.comments(tripId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.trip(tripId), exact: true });
  };
  const add = useMutation({
    mutationFn: (text: string) => endpoints.addComment(tripId, text),
    onSuccess: () => {
      setBody('');
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (commentId: string) => endpoints.deleteComment(tripId, commentId),
    onSuccess: refresh,
  });

  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {user ? (
        <form
          className="flex gap-3 rounded-3xl bg-card p-4 shadow-card ring-1 ring-line/70"
          onSubmit={(event) => {
            event.preventDefault();
            if (body.trim()) add.mutate(body.trim());
          }}
        >
          <Avatar name={user.displayName} src={user.avatarUrl} size="md" />
          <div className="flex-1">
            <Textarea
              rows={2}
              maxLength={1000}
              placeholder="Share a tip or ask the author something…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              aria-label="Write a comment"
            />
            <div className="mt-2 flex justify-end">
              <Button type="submit" size="sm" loading={add.isPending} disabled={!body.trim()}>
                <Send className="h-3.5 w-3.5" /> Post
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <p className="rounded-2xl bg-card p-4 text-center text-sm text-ink-soft ring-1 ring-line">
          <Link
            to="/login"
            className="font-semibold text-brand-700 dark:text-brand-400 hover:underline"
          >
            Log in
          </Link>{' '}
          to join the conversation.
        </p>
      )}

      {comments.isLoading ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title="No comments yet"
          description="Be the first to say something nice."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((comment) => (
            <li key={comment.id} className="flex gap-3 rounded-2xl bg-card p-4 ring-1 ring-line/70">
              <Link to={`/u/${comment.author.username}`}>
                <Avatar
                  name={comment.author.displayName}
                  src={comment.author.avatarUrl}
                  size="sm"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm">
                  <Link
                    to={`/u/${comment.author.username}`}
                    className="font-bold text-ink hover:underline"
                  >
                    {comment.author.displayName}
                  </Link>
                  <span className="text-xs text-ink-muted">{timeAgo(comment.createdAt)}</span>
                  {comment.canDelete && (
                    <button
                      onClick={() => remove.mutate(comment.id)}
                      className="ml-auto rounded-lg p-1 text-ink-muted hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
                      aria-label="Delete comment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{comment.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {comments.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void comments.fetchNextPage()}
            loading={comments.isFetchingNextPage}
          >
            Older comments
          </Button>
        </div>
      )}
    </div>
  );
}
