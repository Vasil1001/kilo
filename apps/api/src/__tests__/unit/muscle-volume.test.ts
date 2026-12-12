import { describe, expect, it } from 'vitest';
import {
  calculateWeeklyMuscleVolume,
  countContinuousTrainingWeeksWithoutDeload,
  getIsoWeekStartUtc,
  type MuscleVolumeSetInput,
} from '../../services/analytics.service.js';

describe('weekly direct & fractional muscle volume', () => {
  it('computes +1.0 direct & +1.0 fractional for primary and +0.5 fractional for secondary muscles', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    const sets: MuscleVolumeSetInput[] = [
      // 3 working bench press sets: chest +3 direct / +3 fractional; triceps & shoulders +1.5 fractional
      {
        setType: 'working',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps', 'shoulders'],
        completedAt: new Date('2026-12-09T18:00:00.000Z'),
      },
      {
        setType: 'working',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps', 'shoulders'],
        completedAt: new Date('2026-12-09T18:03:00.000Z'),
      },
      {
        setType: 'working',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps', 'shoulders'],
        completedAt: new Date('2026-12-09T18:06:00.000Z'),
      },
      // Warmup set must be ignored
      {
        setType: 'warmup',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps'],
        completedAt: new Date('2026-12-09T17:55:00.000Z'),
      },
      // Previous week pushdown: +1 direct/fractional triceps
      {
        setType: 'working',
        primaryMuscle: 'triceps',
        secondaryMuscles: [],
        completedAt: new Date('2026-12-02T18:00:00.000Z'),
      },
    ];

    const result = calculateWeeklyMuscleVolume(sets, 2, now);
    expect(result.weeklyBreakdown).toHaveLength(2);

    const currentWeekKey = getIsoWeekStartUtc(now);
    const currentWeek = result.weeklyBreakdown.find((w) => w.weekStart === currentWeekKey);
    expect(currentWeek?.muscles.find((m) => m.muscle === 'chest')).toEqual({
      muscle: 'chest',
      directSets: 3,
      fractionalSets: 3,
    });
    expect(currentWeek?.muscles.find((m) => m.muscle === 'triceps')).toEqual({
      muscle: 'triceps',
      directSets: 0,
      fractionalSets: 1.5,
    });

    expect(result.totals.find((m) => m.muscle === 'triceps')).toEqual({
      muscle: 'triceps',
      directSets: 1,
      fractionalSets: 2.5,
    });
  });

  it('counts continuous training weeks without deload and stops at gap weeks or deload weeks', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    const weeksAgo = (w: number, isDeload = false) => ({
      completedAt: new Date(now.getTime() - w * 7 * 24 * 60 * 60 * 1000),
      isDeload,
    });

    // 5 consecutive weeks without deload -> 5
    expect(
      countContinuousTrainingWeeksWithoutDeload(
        [weeksAgo(0), weeksAgo(1), weeksAgo(2), weeksAgo(3), weeksAgo(4)],
        now,
      ),
    ).toBe(5);

    // Gap in week 2 breaks streak -> only 2 continuous weeks
    expect(
      countContinuousTrainingWeeksWithoutDeload(
        [weeksAgo(0), weeksAgo(1), weeksAgo(3), weeksAgo(4), weeksAgo(5)],
        now,
      ),
    ).toBe(2);

    // Deload in week 2 stops streak -> 2 continuous weeks
    expect(
      countContinuousTrainingWeeksWithoutDeload(
        [weeksAgo(0), weeksAgo(1), weeksAgo(2, true), weeksAgo(3)],
        now,
      ),
    ).toBe(2);

    // Current week not lifted yet, previous 3 consecutive weeks lifted -> 3
    expect(
      countContinuousTrainingWeeksWithoutDeload([weeksAgo(1), weeksAgo(2), weeksAgo(3)], now),
    ).toBe(3);
  });
});
