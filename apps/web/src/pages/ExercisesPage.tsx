import { zodResolver } from '@hookform/resolvers/zod';
import {
  CreateExerciseBodySchema,
  EQUIPMENT_TYPES,
  type Equipment,
  MUSCLE_GROUPS,
  type MuscleGroup,
} from '@kilo/shared';
import { ChevronRight, Dumbbell, Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { useCreateExercise, useExercises, useMe } from '@/hooks/queries';
import { ApiClientError } from '@/lib/api-client';
import { formatDisplayWeight, formatMuscleLabel } from '@/lib/utils';

export function ExercisesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);

  const search = searchParams.get('search') ?? '';
  const muscleParam = searchParams.get('muscle') ?? '';
  const equipmentParam = searchParams.get('equipment') ?? '';

  const muscle = (MUSCLE_GROUPS as readonly string[]).includes(muscleParam)
    ? (muscleParam as MuscleGroup)
    : undefined;
  const equipment = (EQUIPMENT_TYPES as readonly string[]).includes(equipmentParam)
    ? (equipmentParam as Equipment)
    : undefined;

  const { data: user } = useMe();
  const unit = user?.unitPref ?? 'kg';
  const { data: exercises, isLoading } = useExercises({
    search: search.trim() || undefined,
    muscle,
    equipment,
  });

  const createMutation = useCreateExercise();

  const form = useForm({
    resolver: zodResolver(CreateExerciseBodySchema),
    defaultValues: {
      name: '',
      primaryMuscle: 'chest' as MuscleGroup,
      secondaryMuscles: [] as MuscleGroup[],
      equipment: 'barbell' as Equipment,
      defaultIncrementKg: 2.5,
      isCompound: true,
    },
  });

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const selectedSecondary = form.watch('secondaryMuscles') ?? [];

  const toggleSecondary = (m: MuscleGroup) => {
    const current = new Set(selectedSecondary);
    if (current.has(m)) {
      current.delete(m);
    } else if (current.size < 6) {
      current.add(m);
    }
    form.setValue('secondaryMuscles', [...current]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Exercises</h1>
          <p className="text-xs text-zinc-400">
            Tap any lift to view progression charts &amp; PR history.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New
        </Button>
      </div>

      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => updateParam('search', e.target.value)}
            placeholder="Search exercises..."
            className="pl-10 pr-10"
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => updateParam('search', '')}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => updateParam('muscle', '')}
            className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-medium cursor-pointer ${
              !muscle
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-300'
            }`}
          >
            All Muscles
          </button>
          {MUSCLE_GROUPS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => updateParam('muscle', muscle === m ? '' : m)}
              className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-medium cursor-pointer ${
                muscle === m
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300'
              }`}
            >
              {formatMuscleLabel(m)}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by equipment"
          value={equipment ?? ''}
          onChange={(e) => updateParam('equipment', e.target.value)}
          className="min-h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-200 focus:border-emerald-500 focus:outline-none"
        >
          <option value="">All Equipment</option>
          {EQUIPMENT_TYPES.map((eq) => (
            <option key={eq} value={eq}>
              {formatMuscleLabel(eq)}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-18 animate-pulse rounded-2xl bg-zinc-900/70" />
          ))}
        </div>
      ) : exercises && exercises.length > 0 ? (
        <div className="space-y-2">
          {exercises.map((ex) => (
            <Link key={ex.id} to={`/exercises/${ex.id}`} className="block">
              <Card className="flex items-center justify-between gap-3 transition-colors hover:border-zinc-700">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-zinc-100">{ex.name}</span>
                    {ex.isCustom ? <Badge variant="sky">Custom</Badge> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                    <span className="text-emerald-400">{formatMuscleLabel(ex.primaryMuscle)}</span>
                    <span>•</span>
                    <span>{formatMuscleLabel(ex.equipment)}</span>
                    <span>•</span>
                    <span>+{formatDisplayWeight(ex.defaultIncrementKg, unit)}</span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="py-10 text-center">
          <Dumbbell className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">No matching exercises</p>
          <p className="mt-1 text-xs text-zinc-500">Try clearing filters or add a custom lift.</p>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Custom Exercise"
        subtitle="Added to your personal exercise library."
      >
        <form
          onSubmit={form.handleSubmit(async (values) => {
            await createMutation.mutateAsync(values);
            form.reset();
            setCreateOpen(false);
          })}
          className="space-y-4"
        >
          {createMutation.error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {createMutation.error instanceof ApiClientError
                ? createMutation.error.message
                : 'Failed to create exercise'}
            </div>
          ) : null}

          <div>
            <label htmlFor="ex-name" className="mb-1 block text-xs font-medium text-zinc-400">
              Exercise Name
            </label>
            <Input
              id="ex-name"
              placeholder="e.g. Chest-Supported T-Bar Row"
              {...form.register('name')}
            />
            {form.formState.errors.name ? (
              <p className="mt-1 text-xs text-rose-400">{form.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ex-primary" className="mb-1 block text-xs font-medium text-zinc-400">
                Primary Muscle
              </label>
              <select
                id="ex-primary"
                className="min-h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100"
                {...form.register('primaryMuscle')}
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {formatMuscleLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ex-equip" className="mb-1 block text-xs font-medium text-zinc-400">
                Equipment
              </label>
              <select
                id="ex-equip"
                className="min-h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100"
                {...form.register('equipment')}
              >
                {EQUIPMENT_TYPES.map((eq) => (
                  <option key={eq} value={eq}>
                    {formatMuscleLabel(eq)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Secondary Muscles (+0.5 fractional sets)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_GROUPS.filter((m) => m !== form.watch('primaryMuscle')).map((m) => {
                const active = selectedSecondary.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleSecondary(m)}
                    className={`min-h-9 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {formatMuscleLabel(m)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ex-inc" className="mb-1 block text-xs font-medium text-zinc-400">
                Default Increment (kg)
              </label>
              <Input
                id="ex-inc"
                type="text"
                inputMode="decimal"
                {...form.register('defaultIncrementKg', { valueAsNumber: true })}
              />
            </div>

            <div className="flex items-end">
              <label className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-200">
                <span>Compound lift</span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-500"
                  {...form.register('isCompound')}
                />
              </label>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Saving...' : 'Create Exercise'}
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
