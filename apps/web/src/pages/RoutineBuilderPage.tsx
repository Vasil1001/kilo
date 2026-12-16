import { zodResolver } from '@hookform/resolvers/zod';
import { CreateRoutineBodySchema, PROGRESSION_MODELS } from '@kilo/shared';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import {
  useCreateRoutine,
  useExercises,
  useRoutineDetail,
  useUpdateRoutine,
} from '@/hooks/queries';
import { ApiClientError } from '@/lib/api-client';
import { formatMuscleLabel } from '@/lib/utils';

export function RoutineBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const { data: existingRoutine, isLoading: loadingRoutine } = useRoutineDetail(id);
  const { data: exercises } = useExercises();
  const createMutation = useCreateRoutine();
  const updateMutation = useUpdateRoutine(id ?? '');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [exerciseLabels, setExerciseLabels] = useState<Record<string, string>>({});

  const form = useForm({
    resolver: zodResolver(CreateRoutineBodySchema),
    defaultValues: {
      name: '',
      notes: '',
      exercises: [] as Array<{
        exerciseId: string;
        sortOrder: number;
        targetSets: number;
        repMin: number;
        repMax: number;
        progressionModel: 'DOUBLE' | 'DYNAMIC';
        weightIncrementKg: number;
        restSeconds: number;
      }>,
    },
  });

  const { fields, append, remove, swap } = useFieldArray({
    control: form.control,
    name: 'exercises',
  });

  useEffect(() => {
    if (!existingRoutine) return;
    const labels: Record<string, string> = {};
    for (const ex of existingRoutine.exercises) {
      labels[ex.exerciseId] = ex.exerciseName;
    }
    setExerciseLabels((prev) => ({ ...prev, ...labels }));

    form.reset({
      name: existingRoutine.name,
      notes: existingRoutine.notes ?? '',
      exercises: existingRoutine.exercises.map((ex, idx) => ({
        exerciseId: ex.exerciseId,
        sortOrder: idx,
        targetSets: ex.targetSets,
        repMin: ex.repMin,
        repMax: ex.repMax,
        progressionModel: ex.progressionModel,
        weightIncrementKg: ex.weightIncrementKg,
        restSeconds: ex.restSeconds,
      })),
    });
  }, [existingRoutine, form]);

  const exerciseNameFor = (exerciseId: string): string => {
    if (exerciseLabels[exerciseId]) return exerciseLabels[exerciseId];
    return exercises?.find((e) => e.id === exerciseId)?.name ?? 'Selected Exercise';
  };

  const filteredPickerExercises = (exercises ?? []).filter((e) =>
    pickerSearch.trim() ? e.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()) : true,
  );

  const mutation = isEditing ? updateMutation : createMutation;

  if (isEditing && loadingRoutine) {
    return <div className="h-48 animate-pulse rounded-2xl bg-zinc-900/70" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Go back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {isEditing ? 'Edit Routine' : 'New Routine'}
          </h1>
          <p className="text-xs text-zinc-400">
            Configure target sets, rep range, progression model &amp; rest timer.
          </p>
        </div>
      </div>

      <form
        onSubmit={form.handleSubmit(async (values) => {
          const payload = {
            ...values,
            notes: values.notes?.trim() ? values.notes.trim() : null,
            exercises: values.exercises.map((ex, idx) => ({ ...ex, sortOrder: idx })),
          };
          if (isEditing) {
            await updateMutation.mutateAsync(payload);
          } else {
            await createMutation.mutateAsync(payload);
          }
          navigate('/');
        })}
        className="space-y-4"
      >
        {mutation.error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {mutation.error instanceof ApiClientError
              ? mutation.error.message
              : 'Failed to save routine'}
          </div>
        ) : null}

        <Card className="space-y-3">
          <div>
            <label htmlFor="routine-name" className="mb-1 block text-xs font-medium text-zinc-400">
              Routine Name
            </label>
            <Input id="routine-name" placeholder="e.g. Upper A" {...form.register('name')} />
            {form.formState.errors.name ? (
              <p className="mt-1 text-xs text-rose-400">{form.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="routine-notes" className="mb-1 block text-xs font-medium text-zinc-400">
              Notes (optional)
            </label>
            <Input
              id="routine-notes"
              placeholder="Focus on controlled eccentric..."
              {...form.register('notes')}
            />
          </div>
        </Card>

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">Exercises ({fields.length})</h2>
          <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Exercise
          </Button>
        </div>

        {form.formState.errors.exercises?.message ? (
          <p className="text-xs text-rose-400">{form.formState.errors.exercises.message}</p>
        ) : null}

        <div className="space-y-3">
          {fields.map((field, idx) => (
            <Card key={field.id} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-100">
                  {idx + 1}. {exerciseNameFor(field.exerciseId)}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move exercise up"
                    disabled={idx === 0}
                    onClick={() => swap(idx, idx - 1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move exercise down"
                    disabled={idx === fields.length - 1}
                    onClick={() => swap(idx, idx + 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove exercise"
                    onClick={() => remove(idx)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor={`ex-${field.id}-sets`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Sets
                  </label>
                  <Input
                    id={`ex-${field.id}-sets`}
                    type="text"
                    inputMode="numeric"
                    {...form.register(`exercises.${idx}.targetSets`, { valueAsNumber: true })}
                  />
                </div>
                <div>
                  <label
                    htmlFor={`ex-${field.id}-rep-min`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Rep Min
                  </label>
                  <Input
                    id={`ex-${field.id}-rep-min`}
                    type="text"
                    inputMode="numeric"
                    {...form.register(`exercises.${idx}.repMin`, { valueAsNumber: true })}
                  />
                </div>
                <div>
                  <label
                    htmlFor={`ex-${field.id}-rep-max`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Rep Max
                  </label>
                  <Input
                    id={`ex-${field.id}-rep-max`}
                    type="text"
                    inputMode="numeric"
                    {...form.register(`exercises.${idx}.repMax`, { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor={`ex-${field.id}-model`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Model
                  </label>
                  <select
                    id={`ex-${field.id}-model`}
                    className="min-h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-100"
                    {...form.register(`exercises.${idx}.progressionModel`)}
                  >
                    {PROGRESSION_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={`ex-${field.id}-inc`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Inc (kg)
                  </label>
                  <Input
                    id={`ex-${field.id}-inc`}
                    type="text"
                    inputMode="decimal"
                    {...form.register(`exercises.${idx}.weightIncrementKg`, {
                      valueAsNumber: true,
                    })}
                  />
                </div>
                <div>
                  <label
                    htmlFor={`ex-${field.id}-rest`}
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Rest (s)
                  </label>
                  <Input
                    id={`ex-${field.id}-rest`}
                    type="text"
                    inputMode="numeric"
                    {...form.register(`exercises.${idx}.restSeconds`, { valueAsNumber: true })}
                  />
                </div>
              </div>
              {form.formState.errors.exercises?.[idx]?.repMin ? (
                <p className="text-xs text-rose-400">
                  {form.formState.errors.exercises[idx]?.repMin?.message}
                </p>
              ) : null}
            </Card>
          ))}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={mutation.isPending || fields.length === 0}
        >
          {mutation.isPending ? 'Saving Routine...' : isEditing ? 'Save Changes' : 'Create Routine'}
        </Button>
      </form>

      <Sheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Exercise"
        subtitle="Select a movement to add to this routine."
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Search exercises..."
              className="pl-10"
            />
          </div>

          <div className="space-y-1.5">
            {filteredPickerExercises.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setExerciseLabels((prev) => ({ ...prev, [ex.id]: ex.name }));
                  append({
                    exerciseId: ex.id,
                    sortOrder: fields.length,
                    targetSets: 3,
                    repMin: ex.isCompound ? 6 : 10,
                    repMax: ex.isCompound ? 8 : 12,
                    progressionModel: 'DOUBLE',
                    weightIncrementKg: ex.defaultIncrementKg,
                    restSeconds: ex.isCompound ? 150 : 90,
                  });
                  setPickerOpen(false);
                }}
                className="flex min-h-12 w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2 text-left hover:border-emerald-500/40 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">{ex.name}</p>
                  <p className="text-xs text-zinc-400">
                    {formatMuscleLabel(ex.primaryMuscle)} • {formatMuscleLabel(ex.equipment)}
                  </p>
                </div>
                <Plus className="h-4 w-4 text-emerald-400" />
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
