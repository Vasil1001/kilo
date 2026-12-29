import { describe, expect, it } from 'vitest';
import {
  evaluateExerciseProgression,
  evaluateSystemicDeload,
  type ProgressionSessionRecord,
  type RoutineProgressionConfig,
} from '../../services/progression.service.js';

const baseDoubleConfig: RoutineProgressionConfig = {
  targetSets: 3,
  repMin: 6,
  repMax: 8,
  progressionModel: 'DOUBLE',
  weightIncrementKg: 2.5,
};

function makeSession(
  id: string,
  daysAgo: number,
  sets: Array<{ weightKg: number; reps: number; rir?: number | null }>,
  jointDiscomfort = false,
): ProgressionSessionRecord {
  return {
    sessionId: id,
    completedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
    jointDiscomfort,
    workingSets: sets.map((s, idx) => ({
      setNumber: idx + 1,
      weightKg: s.weightKg,
      reps: s.reps,
      rir: s.rir === undefined ? 1 : s.rir,
    })),
  };
}

describe('progression.service', () => {
  it('returns BASELINE when no completed non-deload sessions exist', () => {
    const target = evaluateExerciseProgression(baseDoubleConfig, []);
    expect(target.action).toBe('BASELINE');
    expect(target.cues).toEqual([]);
    expect(target.setTargets).toHaveLength(3);
    expect(target.setTargets[0]).toEqual({
      setNumber: 1,
      weightKg: 0,
      reps: 6,
      action: 'BASELINE',
    });
  });

  it('DOUBLE: bumps weight and resets to repMin when all prescribed sets hit repMax with rir >= 1', () => {
    const sessions = [
      makeSession('s1', 2, [
        { weightKg: 80, reps: 8, rir: 2 },
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 1 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('INCREASE_WEIGHT');
    expect(target.setTargets.every((s) => s.weightKg === 82.5 && s.reps === 6)).toBe(true);
  });

  it('DOUBLE: blocks weight bump when RIR is 0 even if all sets reach repMax', () => {
    const sessions = [
      makeSession('s1', 2, [
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 0 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('HOLD');
    expect(target.setTargets.every((s) => s.weightKg === 80 && s.reps === 8)).toBe(true);
  });

  it('DOUBLE: holds weight and nudges lagging sets by +1 rep', () => {
    const sessions = [
      makeSession('s2', 2, [
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 7, rir: 1 },
        { weightKg: 80, reps: 6, rir: 1 },
      ]),
      makeSession('s1', 5, [
        { weightKg: 80, reps: 7, rir: 1 },
        { weightKg: 80, reps: 6, rir: 1 },
        { weightKg: 80, reps: 6, rir: 1 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('INCREASE_REPS');
    expect(target.setTargets).toEqual([
      { setNumber: 1, weightKg: 80, reps: 8, action: 'HOLD' },
      { setNumber: 2, weightKg: 80, reps: 8, action: 'INCREASE_REPS' },
      { setNumber: 3, weightKg: 80, reps: 7, action: 'INCREASE_REPS' },
    ]);
  });

  it('DYNAMIC: bumps individual sets that hit repMax independently of lagging sets', () => {
    const dynamicConfig: RoutineProgressionConfig = {
      ...baseDoubleConfig,
      progressionModel: 'DYNAMIC',
    };
    const sessions = [
      makeSession('s1', 2, [
        { weightKg: 50, reps: 8, rir: 1 },
        { weightKg: 50, reps: 7, rir: 1 },
        { weightKg: 50, reps: 6, rir: 1 },
      ]),
    ];

    const target = evaluateExerciseProgression(dynamicConfig, sessions);
    expect(target.action).toBe('INCREASE_WEIGHT');
    expect(target.setTargets).toEqual([
      { setNumber: 1, weightKg: 52.5, reps: 6, action: 'INCREASE_WEIGHT' },
      { setNumber: 2, weightKg: 50, reps: 8, action: 'INCREASE_REPS' },
      { setNumber: 3, weightKg: 50, reps: 7, action: 'INCREASE_REPS' },
    ]);
  });

  it('1-session decline guardrail: HOLDs without dropping weight on one off-day', () => {
    const sessions = [
      makeSession('s2', 2, [
        { weightKg: 80, reps: 5, rir: 0 },
        { weightKg: 80, reps: 5, rir: 0 },
        { weightKg: 80, reps: 5, rir: 0 },
      ]),
      makeSession('s1', 6, [
        { weightKg: 80, reps: 7, rir: 1 },
        { weightKg: 80, reps: 7, rir: 1 },
        { weightKg: 80, reps: 6, rir: 1 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('HOLD');
    expect(target.cues).not.toContain('STEP_BACK_CUE');
    expect(target.setTargets.every((s) => s.weightKg === 80)).toBe(true);
  });

  it('2-session failure guardrail: STEPs BACK by -1x increment after 2 consecutive sessions below repMin', () => {
    const sessions = [
      makeSession('s3', 2, [
        { weightKg: 82.5, reps: 5, rir: 0 },
        { weightKg: 82.5, reps: 4, rir: 0 },
        { weightKg: 82.5, reps: 4, rir: 0 },
      ]),
      makeSession('s2', 5, [
        { weightKg: 82.5, reps: 5, rir: 0 },
        { weightKg: 82.5, reps: 5, rir: 0 },
        { weightKg: 82.5, reps: 4, rir: 0 },
      ]),
      makeSession('s1', 9, [
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 1 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('STEP_BACK');
    expect(target.cues).toContain('STEP_BACK_CUE');
    expect(target.setTargets.every((s) => s.weightKg === 80 && s.reps === 6)).toBe(true);
  });

  it('attaches PLATEAU_CUE after 3 consecutive sessions with no improvement at equal/greater load', () => {
    const rowConfig: RoutineProgressionConfig = {
      targetSets: 3,
      repMin: 8,
      repMax: 10,
      progressionModel: 'DOUBLE',
      weightIncrementKg: 2.5,
    };
    const stalled = [
      { weightKg: 70, reps: 9, rir: 1 },
      { weightKg: 70, reps: 8, rir: 1 },
      { weightKg: 70, reps: 8, rir: 1 },
    ];
    const sessions = [
      makeSession('s3', 2, stalled),
      makeSession('s2', 6, stalled),
      makeSession('s1', 10, stalled),
    ];

    const target = evaluateExerciseProgression(rowConfig, sessions);
    expect(target.cues).toContain('PLATEAU_CUE');
  });

  it('suggests systemic deload for >= 2 plateaus or >= 5 continuous training weeks', () => {
    expect(
      evaluateSystemicDeload({
        activePlateauCount: 1,
        continuousTrainingWeeksWithoutDeload: 4,
      }).suggested,
    ).toBe(false);

    expect(
      evaluateSystemicDeload({
        activePlateauCount: 2,
        continuousTrainingWeeksWithoutDeload: 3,
      }).suggested,
    ).toBe(true);

    expect(
      evaluateSystemicDeload({
        activePlateauCount: 0,
        continuousTrainingWeeksWithoutDeload: 5,
      }).suggested,
    ).toBe(true);
  });

  it('DOUBLE: blocks INCREASE_WEIGHT and attaches JOINT_CAUTION_CUE when latest session flags jointDiscomfort', () => {
    const sessions = [
      makeSession(
        's1',
        2,
        [
          { weightKg: 80, reps: 8, rir: 2 },
          { weightKg: 80, reps: 8, rir: 1 },
          { weightKg: 80, reps: 8, rir: 1 },
        ],
        true,
      ),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('HOLD');
    expect(target.cues).toContain('JOINT_CAUTION_CUE');
    expect(target.setTargets.every((s) => s.weightKg === 80 && s.reps === 8)).toBe(true);
  });

  it('DOUBLE: allows safe rep nudges while holding weight when jointDiscomfort is flagged', () => {
    const sessions = [
      makeSession(
        's1',
        2,
        [
          { weightKg: 80, reps: 8, rir: 1 },
          { weightKg: 80, reps: 7, rir: 1 },
          { weightKg: 80, reps: 6, rir: 1 },
        ],
        true,
      ),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('INCREASE_REPS');
    expect(target.cues).toContain('JOINT_CAUTION_CUE');
    expect(target.setTargets.every((s) => s.weightKg === 80)).toBe(true);
  });

  it('DYNAMIC: blocks per-set weight bumps when latest session flags jointDiscomfort', () => {
    const dynamicConfig: RoutineProgressionConfig = {
      ...baseDoubleConfig,
      progressionModel: 'DYNAMIC',
    };
    const sessions = [
      makeSession(
        's1',
        2,
        [
          { weightKg: 50, reps: 8, rir: 2 },
          { weightKg: 50, reps: 7, rir: 1 },
          { weightKg: 50, reps: 6, rir: 1 },
        ],
        true,
      ),
    ];

    const target = evaluateExerciseProgression(dynamicConfig, sessions);
    expect(target.action).toBe('INCREASE_REPS');
    expect(target.cues).toContain('JOINT_CAUTION_CUE');
    expect(target.setTargets[0]).toEqual({
      setNumber: 1,
      weightKg: 50,
      reps: 8,
      action: 'HOLD',
    });
  });

  it('allows weight bump again once latest session clears jointDiscomfort', () => {
    const sessions = [
      makeSession(
        's2',
        2,
        [
          { weightKg: 80, reps: 8, rir: 2 },
          { weightKg: 80, reps: 8, rir: 1 },
          { weightKg: 80, reps: 8, rir: 1 },
        ],
        false,
      ),
      makeSession(
        's1',
        6,
        [
          { weightKg: 80, reps: 8, rir: 1 },
          { weightKg: 80, reps: 8, rir: 1 },
          { weightKg: 80, reps: 8, rir: 1 },
        ],
        true,
      ),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('INCREASE_WEIGHT');
    expect(target.cues).not.toContain('JOINT_CAUTION_CUE');
    expect(target.setTargets.every((s) => s.weightKg === 82.5)).toBe(true);
  });

  it('retains STEP_BACK alongside JOINT_CAUTION_CUE on 2-session failure with jointDiscomfort', () => {
    const sessions = [
      makeSession(
        's2',
        2,
        [
          { weightKg: 82.5, reps: 4, rir: 0 },
          { weightKg: 82.5, reps: 4, rir: 0 },
          { weightKg: 82.5, reps: 4, rir: 0 },
        ],
        true,
      ),
      makeSession('s1', 5, [
        { weightKg: 82.5, reps: 5, rir: 0 },
        { weightKg: 82.5, reps: 4, rir: 0 },
        { weightKg: 82.5, reps: 4, rir: 0 },
      ]),
    ];

    const target = evaluateExerciseProgression(baseDoubleConfig, sessions);
    expect(target.action).toBe('STEP_BACK');
    expect(target.cues).toContain('STEP_BACK_CUE');
    expect(target.cues).toContain('JOINT_CAUTION_CUE');
  });
});
