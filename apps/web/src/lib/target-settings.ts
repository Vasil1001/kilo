import type { PinnedLiftDto, ProgressionModel, PutMyLiftsBody, UnitPref } from '@kilo/shared';
import { fromDisplayWeight } from '@/lib/utils';

export interface TargetSettingsFormInput {
  exerciseId: string;
  targetSetsText: string;
  repMinText: string;
  repMaxText: string;
  incrementText: string;
  restSecondsText: string;
  progressionModel: ProgressionModel;
  unit: UnitPref;
}

export function buildTargetSettingsPayload(
  input: TargetSettingsFormInput,
  myLifts: PinnedLiftDto[],
): { ok: true; body: PutMyLiftsBody } | { ok: false; error: string } {
  const parsedSets = Number.parseInt(input.targetSetsText, 10);
  const parsedRepMin = Number.parseInt(input.repMinText, 10);
  const parsedRepMax = Number.parseInt(input.repMaxText, 10);
  const parsedIncDisplay = Number.parseFloat(input.incrementText);
  const parsedRest = Number.parseInt(input.restSecondsText, 10);

  if (!Number.isInteger(parsedSets) || parsedSets < 1 || parsedSets > 20) {
    return { ok: false, error: 'Sets must be a whole number between 1 and 20.' };
  }
  if (!Number.isInteger(parsedRepMin) || parsedRepMin < 1 || parsedRepMin > 50) {
    return { ok: false, error: 'Min reps must be between 1 and 50.' };
  }
  if (!Number.isInteger(parsedRepMax) || parsedRepMax < 1 || parsedRepMax > 50) {
    return { ok: false, error: 'Max reps must be between 1 and 50.' };
  }
  if (parsedRepMin > parsedRepMax) {
    return { ok: false, error: 'Min reps must be less than or equal to Max reps.' };
  }
  if (!Number.isFinite(parsedIncDisplay) || parsedIncDisplay <= 0) {
    return { ok: false, error: `Weight increment must be greater than 0 ${input.unit}.` };
  }

  const weightIncrementKg = fromDisplayWeight(parsedIncDisplay, input.unit);
  if (!Number.isFinite(weightIncrementKg) || weightIncrementKg <= 0 || weightIncrementKg > 50) {
    return { ok: false, error: 'Weight increment must be between 0.1 and 50 kg.' };
  }
  if (!Number.isInteger(parsedRest) || parsedRest < 15 || parsedRest > 600) {
    return { ok: false, error: 'Rest timer must be between 15 and 600 seconds.' };
  }

  const updatedTargetItem = {
    exerciseId: input.exerciseId,
    targetSets: parsedSets,
    repMin: parsedRepMin,
    repMax: parsedRepMax,
    progressionModel: input.progressionModel,
    weightIncrementKg,
    restSeconds: parsedRest,
  };

  const alreadyPinned = myLifts.some((l) => l.exerciseId === input.exerciseId);
  if (!alreadyPinned && myLifts.length >= 40) {
    return {
      ok: false,
      error: 'My Lifts is full (max 40). Unpin a lift first to customize this one.',
    };
  }

  const payloadLifts = alreadyPinned
    ? myLifts.map((l) =>
        l.exerciseId === input.exerciseId ? updatedTargetItem : { exerciseId: l.exerciseId },
      )
    : [...myLifts.map((l) => ({ exerciseId: l.exerciseId })), updatedTargetItem];

  return { ok: true, body: { lifts: payloadLifts } };
}
