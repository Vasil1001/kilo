import type { SetType, UnitPref } from './enums.js';

const KG_TO_LB_FACTOR = 2.20462262185;

/**
 * Rounds a finite number to a fixed number of decimal places.
 */
export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Guarded Epley estimated 1RM calculation:
 * - Only valid for working sets with weightKg > 0 and integer reps in [1, 12].
 * - reps === 1 returns exact weightKg (no +3.33% artifact).
 * - 2 <= reps <= 12 returns weightKg * (1 + reps / 30) rounded to 2 decimals.
 * - reps > 12 (or invalid/warmup/zero weight) returns null.
 */
export function calculateGuardedE1rm(
  weightKg: number,
  reps: number,
  setType: SetType = 'working',
): number | null {
  if (setType !== 'working') {
    return null;
  }
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    return null;
  }
  if (!Number.isInteger(reps) || reps < 1 || reps > 12) {
    return null;
  }
  if (reps === 1) {
    return roundTo(weightKg, 2);
  }
  return roundTo(weightKg * (1 + reps / 30), 2);
}

/**
 * Converts kilograms to pounds.
 */
export function kgToLb(kg: number, decimals = 2): number {
  return roundTo(kg * KG_TO_LB_FACTOR, decimals);
}

/**
 * Converts pounds to kilograms.
 */
export function lbToKg(lb: number, decimals = 2): number {
  return roundTo(lb / KG_TO_LB_FACTOR, decimals);
}

/**
 * Formats a canonical kilogram weight for display in the requested unit.
 */
export function formatWeight(kg: number, unit: UnitPref): string {
  const converted = unit === 'lb' ? kgToLb(kg, 1) : roundTo(kg, 2);
  return `${converted} ${unit}`;
}

/**
 * Computes volume load (kg * reps) for a working set; returns 0 for warmups.
 */
export function calculateSetVolume(
  weightKg: number,
  reps: number,
  setType: SetType = 'working',
): number {
  if (setType !== 'working' || weightKg <= 0 || reps <= 0) {
    return 0;
  }
  return roundTo(weightKg * reps, 2);
}
