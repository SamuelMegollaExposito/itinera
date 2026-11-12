import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/auth/useAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageLoader } from '@/components/layout/PageLoader';
import { ExplorePage } from '@/pages/ExplorePage';
import { LoginPage, RegisterPage } from '@/pages/AuthPages';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Route-level code splitting: the map, charts and drag & drop only load on the trip page.
const TripPage = lazy(() => import('@/pages/TripPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const MyTripsPage = lazy(() => import('@/pages/MyTripsPage'));

/** Redirects anonymous users to /login, remembering where they wanted to go. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

/** @description Application routes. */
export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<ExplorePage />} />
        <Route
          path="/following"
          element={
            <RequireAuth>
              <ExplorePage feed="following" />
            </RequireAuth>
          }
        />
        <Route
          path="/trips"
          element={
            <RequireAuth>
              <Suspense fallback={<PageLoader />}>
                <MyTripsPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route
          path="/trips/:tripId"
          element={
            <Suspense fallback={<PageLoader />}>
              <TripPage />
            </Suspense>
          }
        />
        <Route
          path="/u/:username"
          element={
            <Suspense fallback={<PageLoader />}>
              <ProfilePage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Routes>
  );
}
