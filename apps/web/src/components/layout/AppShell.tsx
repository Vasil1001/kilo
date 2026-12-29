import { BarChart3, Clock, Dumbbell, History, Home, Play, Settings, Sparkles } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { KiloMark } from '@/components/ui/KiloMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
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
  return `${hours}h ${mins}m left`;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/workout', label: 'Workout', icon: Play, end: false },
  { to: '/exercises', label: 'Library', icon: Dumbbell, end: false },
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
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <KiloMark className="h-7 w-7" />
            <span className="text-base font-bold tracking-tight">Kilo</span>
          </Link>

          <div className="flex items-center gap-2">
            {isRunning &&
            location.pathname !== '/workout' &&
            !/^\/exercises\/.+/.test(location.pathname) ? (
              <Link
                to="/workout"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-[var(--accent-mint-soft)] px-3 text-xs font-semibold tabular-nums text-[var(--accent-mint-ink)]"
              >
                <Clock className="h-3.5 w-3.5" />
                {formatSecondsClock(remainingSeconds)}
              </Link>
            ) : null}

            <ThemeToggle className="h-11 w-11" />

            <Link
              to="/settings"
              aria-label="Settings"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {user?.isDemo ? (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] px-4 py-1.5 text-center text-[11px] font-medium text-[var(--accent-amber-ink)]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" />
              Live Demo ({formatDemoExpiry(user.demoExpiresAt)}) &bull; 8 weeks &amp; 12 pinned
              lifts ready
            </span>
          </div>
        ) : null}

        {showActiveWorkoutBanner ? (
          <Link
            to="/workout"
            className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--accent-mint-soft)] px-4 py-2 text-xs font-medium text-[var(--accent-mint-ink)]"
          >
            <span className="truncate">Active workout: {sessionName || 'Session in progress'}</span>
            <Badge variant="emerald">Resume</Badge>
          </Link>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-5">{children}</main>

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl safe-bottom"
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
                    isActive
                      ? 'text-[var(--accent-mint)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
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
