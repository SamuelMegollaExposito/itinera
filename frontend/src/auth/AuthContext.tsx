import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { tokenStore } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { Account, AuthResponse } from '@/api/types';
import { AuthContext } from './useAuth';
import type { AuthContextValue } from './useAuth';

/**
 * @description Holds the authenticated user for the whole app.
 * On mount it validates the stored JWT with `GET /auth/me`; an invalid or
 * expired token is discarded silently.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(() => tokenStore.get() !== null);

  useEffect(() => {
    if (!tokenStore.get()) return;
    endpoints
      .me()
      .then(({ user: account }) => setUser(account))
      .catch(() => tokenStore.clear())
      .finally(() => setIsLoading(false));
  }, []);

  const start = useCallback(
    (response: AuthResponse) => {
      tokenStore.set(response.token);
      setUser(response.user);
      // Feeds contain per-user flags (liked/favourited): refetch them for the new user.
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login: async (email, password) => start(await endpoints.login({ email, password })),
      register: async (input) => start(await endpoints.register(input)),
      logout: () => {
        tokenStore.clear();
        setUser(null);
        queryClient.clear();
      },
    }),
    [user, isLoading, start, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
