import { ExternalLink, LogOut, Scale, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useDemoLogin, useLogout, useMe, useUpdateUnitPref } from '@/hooks/queries';

export function SettingsPage() {
  const { data: user } = useMe();
  const updateUnitMutation = useUpdateUnitPref();
  const logoutMutation = useLogout();
  const demoMutation = useDemoLogin();

  if (!user) return null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-zinc-400">Units, account preferences, and API documentation.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          {user.isDemo ? (
            <Badge variant="amber">24h Guest Demo</Badge>
          ) : (
            <Badge variant="emerald">Standard</Badge>
          )}
        </CardHeader>
        <div className="space-y-2 text-sm text-zinc-300">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Email</span>
            <span className="font-mono text-xs text-zinc-100">{user.email}</span>
          </div>
          {user.isDemo && user.demoExpiresAt ? (
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Expires</span>
              <span className="text-xs text-amber-200">
                {new Date(user.demoExpiresAt).toLocaleString()}
              </span>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-400" />
            <CardTitle>Weight Unit Preference</CardTitle>
          </div>
        </CardHeader>
        <p className="mb-3 text-xs text-zinc-400">
          Weights are stored canonically in kilograms and converted cleanly in the UI.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(['kg', 'lb'] as const).map((unit) => {
            const active = user.unitPref === unit;
            return (
              <Button
                key={unit}
                variant={active ? 'primary' : 'outline'}
                onClick={() => {
                  if (!active) updateUnitMutation.mutate({ unitPref: unit });
                }}
                disabled={updateUnitMutation.isPending}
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
            className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
          >
            <span>OpenAPI 3.1 Interactive Docs</span>
            <ExternalLink className="h-4 w-4 text-zinc-400" />
          </a>

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => demoMutation.mutate()}
            disabled={demoMutation.isPending}
          >
            <Sparkles className="h-4 w-4" />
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
