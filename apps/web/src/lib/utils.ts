import { kgToLb, lbToKg, roundTo, type UnitPref } from '@kilo/shared';
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function toDisplayWeight(weightKg: number, unit: UnitPref): number {
  return unit === 'lb' ? kgToLb(weightKg, 1) : roundTo(weightKg, 2);
}

export function fromDisplayWeight(displayValue: number, unit: UnitPref): number {
  return unit === 'lb' ? lbToKg(displayValue, 2) : roundTo(displayValue, 2);
}

export function formatDisplayWeight(weightKg: number, unit: UnitPref): string {
  return `${toDisplayWeight(weightKg, unit)} ${unit}`;
}

export function formatVolume(volumeKg: number, unit: UnitPref): string {
  const val = unit === 'lb' ? Math.round(kgToLb(volumeKg, 0)) : Math.round(volumeKg);
  return `${val.toLocaleString()} ${unit}`;
}

export function formatSecondsClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMuscleLabel(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
