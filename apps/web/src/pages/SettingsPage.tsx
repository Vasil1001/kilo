import { ExternalLink, LogOut, Moon, Scale, Sparkles, Sun } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useDemoLogin, useLogout, useMe, useUpdateProfile } from '@/hooks/queries';
import { useThemeStore } from '@/stores/theme.store';

export function SettingsPage() {
  const { data: user } = useMe();
  const updateProfileMutation = useUpdateProfile();
  const logoutMutation = useLogout();
  const demoMutation = useDemoLogin();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  if (!user) return null;

  const actionError = updateProfileMutation.error ?? demoMutation.error ?? logoutMutation.error;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-[var(--ink-muted)]">
          Appearance, weight units, and API documentation.
        </p>
      </div>

      {actionError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {actionError instanceof Error ? actionError.message : 'Unable to complete action'}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          {user.isDemo ? (
            <Badge variant="amber">24h Guest Demo</Badge>
          ) : (
            <Badge variant="emerald">Standard</Badge>
          )}
        </CardHeader>
        <div className="space-y-2 text-sm text-[var(--ink-secondary)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--ink-muted)]">{user.isDemo ? 'Session' : 'Email'}</span>
            {user.isDemo ? (
              <span className="truncate text-xs font-medium text-[var(--ink-primary)]">
                Guest Demo Sandbox
              </span>
            ) : (
              <span className="truncate font-mono text-xs text-[var(--ink-primary)]">
                {user.email}
              </span>
            )}
          </div>
          {user.isDemo && user.demoExpiresAt ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Expires</span>
              <span className="text-xs tabular-nums text-[var(--accent-amber-ink)]">
                {new Date(user.demoExpiresAt).toLocaleString()}
              </span>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={theme === 'dark' ? 'primary' : 'secondary'}
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-4 w-4" />
            Dark (OLED)
          </Button>
          <Button
            variant={theme === 'light' ? 'primary' : 'secondary'}
            onClick={() => setTheme('light')}
          >
            <Sun className="h-4 w-4" />
            Light
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[var(--accent-mint)]" />
            <CardTitle>Weight Unit Preference</CardTitle>
          </div>
        </CardHeader>
        <p className="mb-3 text-xs text-[var(--ink-muted)]">
          Weights are stored canonically in kilograms and converted cleanly in the UI.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(['kg', 'lb'] as const).map((unit) => {
            const active = user.unitPref === unit;
            return (
              <Button
                key={unit}
                variant={active ? 'primary' : 'secondary'}
                onClick={() => {
                  if (!active) updateProfileMutation.mutate({ unitPref: unit });
                }}
                disabled={updateProfileMutation.isPending}
              >
                {unit === 'kg' ? 'Kilograms (kg)' : 'Pounds (lb)'}
              </Button>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Developer &amp; Session Actions</CardTitle>
        </CardHeader>
        <div className="space-y-2.5">
          <a
            href="/docs"
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 w-full items-center justify-between rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <span>OpenAPI 3.1 Interactive Docs</span>
            <ExternalLink className="h-4 w-4 text-[var(--ink-muted)]" />
          </a>

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => demoMutation.mutate()}
            disabled={demoMutation.isPending}
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-mint)]" />
            {demoMutation.isPending ? 'Creating fresh demo...' : 'Start Fresh 8-Week Guest Demo'}
          </Button>

          <Button
            variant="danger"
            className="w-full"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-4 w-4" />
            {logoutMutation.isPending ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
