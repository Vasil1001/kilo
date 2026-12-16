import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { useMe } from '@/hooks/queries';
import { registerSessionExpiredHandler } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { ActiveWorkoutPage } from '@/pages/ActiveWorkoutPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AuthPage } from '@/pages/AuthPage';
import { ExerciseDetailPage } from '@/pages/ExerciseDetailPage';
import { ExercisesPage } from '@/pages/ExercisesPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { HomePage } from '@/pages/HomePage';
import { RoutineBuilderPage } from '@/pages/RoutineBuilderPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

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
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-10 w-10 animate-pulse items-center justify-center rounded-xl bg-emerald-500 font-black text-zinc-950">
          K
        </div>
        <span className="text-xs">Loading Kilo...</span>
      </div>
    </div>
  );
}

function ProtectedLayout({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/auth" replace />;
  return <AppShell>{children}</AppShell>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <FullScreenSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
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
