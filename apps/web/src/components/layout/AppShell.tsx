import { BarChart3, Clock, Dumbbell, History, Home, Play, Settings, Sparkles } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { useMe } from '@/hooks/queries';
import { useRestTimer } from '@/hooks/use-rest-timer';
import { cn, formatSecondsClock } from '@/lib/utils';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

function formatDemoExpiry(iso: string | null): string {
  if (!iso) return '24h guest session';
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'Demo expiring soon';
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  const mins = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${mins}m left in Guest Demo`;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/workout', label: 'Workout', icon: Play, end: false },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell, end: false },
  { to: '/history', label: 'History', icon: History, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { data: user } = useMe();
  const location = useLocation();
  const sessionId = useWorkoutDraftStore((s) => s.sessionId);
  const sessionName = useWorkoutDraftStore((s) => s.sessionName);
  const { isRunning, remainingSeconds } = useRestTimer();
  const [, setNowTick] = useState(0);

  useEffect(() => {
    if (!user?.isDemo) return;
    const id = window.setInterval(() => setNowTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, [user?.isDemo]);

  const showActiveWorkoutBanner = Boolean(sessionId) && location.pathname !== '/workout';

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-sm font-black tracking-tighter text-zinc-950">
              K
            </div>
            <span className="text-base font-bold tracking-tight">Kilo</span>
          </Link>

          <div className="flex items-center gap-2">
            {isRunning && location.pathname !== '/workout' ? (
              <Link
                to="/workout"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300"
              >
                <Clock className="h-3.5 w-3.5" />
                {formatSecondsClock(remainingSeconds)}
              </Link>
            ) : null}

            <Link
              to="/settings"
              aria-label="Settings"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50"
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {user?.isDemo ? (
          <div className="border-t border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Live Demo ({formatDemoExpiry(user.demoExpiresAt)}) — pre-seeded with 8 weeks of lifts
            </span>
          </div>
        ) : null}

        {showActiveWorkoutBanner ? (
          <Link
            to="/workout"
            className="flex items-center justify-between border-t border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15"
          >
            <span className="truncate">Active workout: {sessionName || 'Session in progress'}</span>
            <Badge variant="emerald">Resume</Badge>
          </Link>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-4">{children}</main>

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                    isActive ? 'text-emerald-400' : 'text-zinc-400 hover:text-zinc-100',
                  )
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
