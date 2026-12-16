import { zodResolver } from '@hookform/resolvers/zod';
import { LoginBodySchema, RegisterBodySchema } from '@kilo/shared';
import { Dumbbell, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useDemoLogin, useLogin, useRegister } from '@/hooks/queries';
import { ApiClientError } from '@/lib/api-client';

function formatError(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const demoMutation = useDemoLogin();
  const loginMutation = useLogin();
  const registerMutation = useRegister();

  const loginForm = useForm({
    resolver: zodResolver(LoginBodySchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm({
    resolver: zodResolver(RegisterBodySchema),
    defaultValues: { email: '', password: '', unitPref: 'kg' as const },
  });

  const activeError =
    demoMutation.error ?? (mode === 'login' ? loginMutation.error : registerMutation.error);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 py-8 text-zinc-50">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-xl font-black text-zinc-950 shadow-lg shadow-emerald-500/20">
            K
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Kilo</h1>
          <p className="text-sm text-zinc-400">
            Mobile-first weightlifting log with automatic progressive overload &amp; PR tracking.
          </p>
        </div>

        <Card className="border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 to-zinc-900/90 p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Sparkles className="h-4 w-4" />
              Instant Sandbox — Pre-Loaded with 8 Weeks of Lifts
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">
              Explore live progression targets, plateau cues, PR detection, and Recharts muscle
              volume analytics without creating an account.
            </p>
            <Button
              size="lg"
              className="w-full font-semibold"
              onClick={() => demoMutation.mutate()}
              disabled={demoMutation.isPending}
            >
              <Sparkles className="h-4 w-4" />
              {demoMutation.isPending ? 'Seeding 8-week demo...' : 'Try Live Demo (No Sign-Up)'}
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`min-h-11 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`min-h-11 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-zinc-800 text-zinc-50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {activeError ? (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
              {formatError(activeError)}
            </div>
          ) : null}

          {mode === 'login' ? (
            <form
              onSubmit={loginForm.handleSubmit((values) => loginMutation.mutate(values))}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="lifter@example.com"
                  {...loginForm.register('email')}
                />
                {loginForm.formState.errors.email ? (
                  <p className="mt-1 text-xs text-rose-400">
                    {loginForm.formState.errors.email.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Password
                </label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...loginForm.register('password')}
                />
                {loginForm.formState.errors.password ? (
                  <p className="mt-1 text-xs text-rose-400">
                    {loginForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="w-full"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={registerForm.handleSubmit((values) => registerMutation.mutate(values))}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="register-email"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Email
                </label>
                <Input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  placeholder="lifter@example.com"
                  {...registerForm.register('email')}
                />
                {registerForm.formState.errors.email ? (
                  <p className="mt-1 text-xs text-rose-400">
                    {registerForm.formState.errors.email.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Password (min 8 characters)
                </label>
                <Input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  {...registerForm.register('password')}
                />
                {registerForm.formState.errors.password ? (
                  <p className="mt-1 text-xs text-rose-400">
                    {registerForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-zinc-400">Preferred Unit</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['kg', 'lb'] as const).map((unit) => {
                    const selected = registerForm.watch('unitPref') === unit;
                    return (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => registerForm.setValue('unitPref', unit)}
                        className={`min-h-11 rounded-xl border text-sm font-medium cursor-pointer ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                        }`}
                      >
                        {unit.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="w-full"
                disabled={registerMutation.isPending}
              >
                {registerMutation.isPending ? 'Creating account...' : 'Create Account'}
              </Button>
            </form>
          )}
        </Card>

        <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-zinc-400">
          <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 p-2.5">
            <Dumbbell className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
            1-Tap Set Log
          </div>
          <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 p-2.5">
            <TrendingUp className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
            Smart Overload
          </div>
          <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 p-2.5">
            <Trophy className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
            Instant PRs
          </div>
        </div>
      </div>
    </div>
  );
}
