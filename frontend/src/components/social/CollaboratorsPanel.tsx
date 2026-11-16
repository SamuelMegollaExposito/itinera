import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, Eye, PencilLine, UserMinus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { CollaboratorRole, TripView } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';

const ROLE_META: Record<
  CollaboratorRole,
  { label: string; icon: typeof Crown; description: string }
> = {
  OWNER: { label: 'Owner', icon: Crown, description: 'Full control, can publish and invite' },
  EDITOR: { label: 'Editor', icon: PencilLine, description: 'Can edit days, activities and costs' },
  VIEWER: { label: 'Viewer', icon: Eye, description: 'Read-only access to a private trip' },
};

/** @description Trip members: list, invite by username (owner) and remove/leave. */
export function CollaboratorsPanel({ trip }: { trip: TripView }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<'EDITOR' | 'VIEWER'>('EDITOR');

  const members = useQuery({
    queryKey: queryKeys.collaborators(trip.id),
    queryFn: () => endpoints.collaborators(trip.id),
    enabled: trip.viewer.role !== null,
  });
  const invite = useMutation({
    mutationFn: () => endpoints.inviteCollaborator(trip.id, username.trim().toLowerCase(), role),
    onSuccess: () => {
      setUsername('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.collaborators(trip.id) });
    },
  });
  const remove = useMutation({
    mutationFn: (userId: string) => endpoints.removeCollaborator(trip.id, userId),
    onSuccess: (_result, userId) => {
      if (userId === user?.id) navigate('/trips');
      else void queryClient.invalidateQueries({ queryKey: queryKeys.collaborators(trip.id) });
    },
  });

  if (trip.viewer.role === null) {
    return (
      <p className="mx-auto max-w-xl rounded-2xl bg-card p-6 text-center text-sm text-ink-soft ring-1 ring-line">
        Only members of this trip can see who is planning it.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {trip.viewer.canManage && (
        <form
          className="rounded-3xl bg-card p-5 shadow-card ring-1 ring-line/70"
          onSubmit={(event) => {
            event.preventDefault();
            if (username.trim()) invite.mutate();
          }}
        >
          <h3 className="font-extrabold text-ink">Invite a travel buddy</h3>
          <p className="mb-4 text-sm text-ink-muted">They will see this trip under “My trips”.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-label="Username"
            />
            <Select
              value={role}
              onChange={(e) => setRole(e.target.value as 'EDITOR' | 'VIEWER')}
              className="sm:w-36"
              aria-label="Role"
            >
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </Select>
            <Button type="submit" loading={invite.isPending}>
              <UserPlus className="h-4 w-4" /> Invite
            </Button>
          </div>
          {invite.error && (
            <p className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-300">
              {invite.error.message}
            </p>
          )}
        </form>
      )}

      <ul className="divide-y divide-subtle rounded-3xl bg-card shadow-card ring-1 ring-line/70">
        {members.isLoading
          ? Array.from({ length: 2 }, (_, i) => (
              <li key={i} className="p-4">
                <Skeleton className="h-10" />
              </li>
            ))
          : members.data?.items.map((member) => {
              const meta = ROLE_META[member.role];
              const isSelf = member.user.id === user?.id;
              const canRemove = member.role !== 'OWNER' && (trip.viewer.canManage || isSelf);
              return (
                <li key={member.user.id} className="flex items-center gap-3 p-4">
                  <Link to={`/u/${member.user.username}`}>
                    <Avatar name={member.user.displayName} src={member.user.avatarUrl} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">
                      {member.user.displayName}{' '}
                      {isSelf && <span className="font-medium text-ink-muted">(you)</span>}
                    </p>
                    <p className="text-xs text-ink-muted">{meta.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-1 text-xs font-bold text-ink-soft">
                    <meta.icon className="h-3.5 w-3.5" /> {meta.label}
                  </span>
                  {canRemove && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={isSelf ? 'Leave trip' : `Remove ${member.user.displayName}`}
                      title={isSelf ? 'Leave trip' : 'Remove'}
                      onClick={() => remove.mutate(member.user.id)}
                    >
                      <UserMinus className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
      </ul>
    </div>
  );
}
