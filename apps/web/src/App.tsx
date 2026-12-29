import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, type ReactNode, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { useMe } from '@/hooks/queries';
import { registerSessionExpiredHandler } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

const ActiveWorkoutPage = lazy(() =>
  import('@/pages/ActiveWorkoutPage').then((m) => ({ default: m.ActiveWorkoutPage })),
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const AuthPage = lazy(() => import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const ExerciseDetailPage = lazy(() =>
  import('@/pages/ExerciseDetailPage').then((m) => ({ default: m.ExerciseDetailPage })),
);
const ExercisesPage = lazy(() =>
  import('@/pages/ExercisesPage').then((m) => ({ default: m.ExercisesPage })),
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const RoutineBuilderPage = lazy(() =>
  import('@/pages/RoutineBuilderPage').then((m) => ({ default: m.RoutineBuilderPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function FullScreenSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--ink-muted)]">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-11 w-11 animate-pulse items-center justify-center rounded-2xl bg-[var(--accent-mint)] font-black text-[#04140d]">
          K
        </div>
        <span className="text-xs font-medium">Loading Kilo...</span>
      </div>
    </div>
  );
}

function ProtectedLayout({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <AppShell>
      <Suspense fallback={<FullScreenSpinner />}>{children}</Suspense>
    </AppShell>
  );
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <FullScreenSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <Suspense fallback={<FullScreenSpinner />}>{children}</Suspense>;
}

export function App() {
  useEffect(() => {
    registerSessionExpiredHandler(() => {
      useWorkoutDraftStore.getState().clearDraft();
      queryClient.setQueryData(queryKeys.me, null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/auth"
            element={
              <PublicOnlyRoute>
                <AuthPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/"
            element={
              <ProtectedLayout>
                <HomePage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/routines/new"
            element={
              <ProtectedLayout>
                <RoutineBuilderPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/routines/:id/edit"
            element={
              <ProtectedLayout>
                <RoutineBuilderPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/workout"
            element={
              <ProtectedLayout>
                <ActiveWorkoutPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/exercises"
            element={
              <ProtectedLayout>
                <ExercisesPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/exercises/:id"
            element={
              <ProtectedLayout>
                <ExerciseDetailPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedLayout>
                <HistoryPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedLayout>
                <AnalyticsPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedLayout>
                <SettingsPage />
              </ProtectedLayout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
