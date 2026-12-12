import {
  calculateGuardedE1rm,
  calculateSetVolume,
  formatWeight,
  kgToLb,
  lbToKg,
} from '@kilo/shared';
import { describe, expect, it } from 'vitest';

describe('math helpers & guarded Epley e1RM', () => {
  it('returns exact weight when reps === 1 without +3.33% artifact', () => {
    expect(calculateGuardedE1rm(100, 1, 'working')).toBe(100);
    expect(calculateGuardedE1rm(82.5, 1, 'working')).toBe(82.5);
  });

  it('computes Epley formula rounded to 2 decimals for 2 <= reps <= 12', () => {
    expect(calculateGuardedE1rm(100, 5, 'working')).toBe(116.67);
    expect(calculateGuardedE1rm(80, 8, 'working')).toBe(101.33);
    expect(calculateGuardedE1rm(60, 12, 'working')).toBe(84);
  });

  it('returns null for reps > 12 (e.g. 13, 15)', () => {
    expect(calculateGuardedE1rm(50, 13, 'working')).toBeNull();
    expect(calculateGuardedE1rm(40, 15, 'working')).toBeNull();
  });

  it('returns null for warmup sets, non-positive weight, or invalid reps', () => {
    expect(calculateGuardedE1rm(100, 5, 'warmup')).toBeNull();
    expect(calculateGuardedE1rm(0, 8, 'working')).toBeNull();
    expect(calculateGuardedE1rm(-20, 8, 'working')).toBeNull();
    expect(calculateGuardedE1rm(60, 0, 'working')).toBeNull();
    expect(calculateGuardedE1rm(60, 5.5, 'working')).toBeNull();
  });

  it('converts between kg and lb and computes set volume', () => {
    expect(kgToLb(100)).toBe(220.46);
    expect(lbToKg(220.46)).toBe(100);
    expect(formatWeight(80, 'kg')).toBe('80 kg');
    expect(formatWeight(80, 'lb')).toBe('176.4 lb');
    expect(calculateSetVolume(80, 8, 'working')).toBe(640);
    expect(calculateSetVolume(40, 8, 'warmup')).toBe(0);
  });
});
