import crypto from 'node:crypto';
import { calculateGuardedE1rm } from '@kilo/shared';
import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  exercises,
  routineExercises,
  routines,
  userPinnedExercises,
  users,
  workoutSessions,
  workoutSets,
} from '../db/schema.js';
import { type IssuedAuthBundle, issueSessionTokens } from './auth.service.js';
import { recomputeExercisePrs } from './pr.service.js';

const DEMO_EXERCISE_NAMES = [
  'Barbell Bench Press',
  'Barbell Row',
  'Overhead Press',
  'Lat Pulldown',
  'Dumbbell Lateral Raise',
  'Barbell Back Squat',
  'Romanian Deadlift',
  'Leg Press',
  'Lying Leg Curl',
  'Standing Calf Raise',
  'EZ-Bar Preacher Curl',
  'Machine Chest Press',
  'Single-Arm Cable Triceps Extension',
  'Seated Ab Crunch Machine',
] as const;

type DemoExerciseName = (typeof DEMO_EXERCISE_NAMES)[number];

interface PlannedSetSpec {
  weightKg: number;
  reps: number;
  rir: number | null;
  jointDiscomfort?: boolean;
}

const UPPER_BENCH_PROGRESSION: PlannedSetSpec[][] = [
  [
    { weightKg: 72.5, reps: 8, rir: 2 },
    { weightKg: 72.5, reps: 8, rir: 2 },
    { weightKg: 72.5, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 75, reps: 7, rir: 2 },
    { weightKg: 75, reps: 7, rir: 1 },
    { weightKg: 75, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 75, reps: 8, rir: 2 },
    { weightKg: 75, reps: 8, rir: 1 },
    { weightKg: 75, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 77.5, reps: 7, rir: 2 },
    { weightKg: 77.5, reps: 7, rir: 1 },
    { weightKg: 77.5, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 77.5, reps: 8, rir: 2 },
    { weightKg: 77.5, reps: 8, rir: 1 },
    { weightKg: 77.5, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 80, reps: 6, rir: 2 },
    { weightKg: 80, reps: 6, rir: 1 },
    { weightKg: 80, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 80, reps: 7, rir: 2 },
    { weightKg: 80, reps: 7, rir: 1 },
    { weightKg: 80, reps: 7, rir: 1 },
  ],
  // Latest Upper A: all 3 sets hit repMax (8) with rir >= 1 -> triggers +2.5kg bump to 82.5kg
  [
    { weightKg: 80, reps: 8, rir: 2 },
    { weightKg: 80, reps: 8, rir: 1 },
    { weightKg: 80, reps: 8, rir: 1 },
  ],
];

const UPPER_ROW_PROGRESSION: PlannedSetSpec[][] = [
  [
    { weightKg: 62.5, reps: 9, rir: 2 },
    { weightKg: 62.5, reps: 9, rir: 2 },
    { weightKg: 62.5, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 65, reps: 9, rir: 2 },
    { weightKg: 65, reps: 8, rir: 2 },
    { weightKg: 65, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 65, reps: 10, rir: 2 },
    { weightKg: 65, reps: 10, rir: 1 },
    { weightKg: 65, reps: 10, rir: 1 },
  ],
  [
    { weightKg: 67.5, reps: 9, rir: 2 },
    { weightKg: 67.5, reps: 9, rir: 1 },
    { weightKg: 67.5, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 67.5, reps: 10, rir: 2 },
    { weightKg: 67.5, reps: 10, rir: 1 },
    { weightKg: 67.5, reps: 10, rir: 1 },
  ],
  // Last 3 consecutive sessions stalled at 70kg x 9, 8, 8 -> triggers PLATEAU_CUE
  [
    { weightKg: 70, reps: 9, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 70, reps: 9, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 70, reps: 9, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
    { weightKg: 70, reps: 8, rir: 1 },
  ],
];

const UPPER_OHP_PROGRESSION: PlannedSetSpec[][] = [
  [
    { weightKg: 45, reps: 7, rir: 2 },
    { weightKg: 45, reps: 6, rir: 2 },
    { weightKg: 45, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 45, reps: 8, rir: 2 },
    { weightKg: 45, reps: 7, rir: 1 },
    { weightKg: 45, reps: 7, rir: 1 },
  ],
  [
    { weightKg: 47.5, reps: 6, rir: 2 },
    { weightKg: 45, reps: 8, rir: 1 },
    { weightKg: 45, reps: 7, rir: 1 },
  ],
  [
    { weightKg: 47.5, reps: 7, rir: 2 },
    { weightKg: 47.5, reps: 6, rir: 1 },
    { weightKg: 45, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 47.5, reps: 8, rir: 1 },
    { weightKg: 47.5, reps: 7, rir: 1 },
    { weightKg: 47.5, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 50, reps: 6, rir: 2 },
    { weightKg: 47.5, reps: 8, rir: 1 },
    { weightKg: 47.5, reps: 7, rir: 1 },
  ],
  [
    { weightKg: 50, reps: 7, rir: 1 },
    { weightKg: 50, reps: 6, rir: 1 },
    { weightKg: 47.5, reps: 8, rir: 1 },
  ],
  // Dynamic progression: Set 1 hits repMax (8) -> bumps to 52.5kg; Sets 2-3 stay at 50kg
  [
    { weightKg: 50, reps: 8, rir: 1 },
    { weightKg: 50, reps: 7, rir: 1 },
    { weightKg: 50, reps: 6, rir: 1 },
  ],
];

const SQUAT_PROGRESSION: PlannedSetSpec[][] = [
  [
    { weightKg: 95, reps: 6, rir: 2 },
    { weightKg: 95, reps: 6, rir: 2 },
    { weightKg: 95, reps: 5, rir: 1 },
  ],
  [
    { weightKg: 95, reps: 7, rir: 2 },
    { weightKg: 95, reps: 7, rir: 1 },
    { weightKg: 95, reps: 7, rir: 1 },
  ],
  [
    { weightKg: 95, reps: 8, rir: 2 },
    { weightKg: 95, reps: 8, rir: 1 },
    { weightKg: 95, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 97.5, reps: 6, rir: 2 },
    { weightKg: 97.5, reps: 6, rir: 1 },
    { weightKg: 97.5, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 97.5, reps: 8, rir: 2 },
    { weightKg: 97.5, reps: 8, rir: 1 },
    { weightKg: 97.5, reps: 8, rir: 1 },
  ],
  [
    { weightKg: 100, reps: 6, rir: 2 },
    { weightKg: 100, reps: 6, rir: 1 },
    { weightKg: 100, reps: 5, rir: 1 },
  ],
  [
    { weightKg: 100, reps: 7, rir: 2 },
    { weightKg: 100, reps: 7, rir: 1 },
    { weightKg: 100, reps: 6, rir: 1 },
  ],
  [
    { weightKg: 100, reps: 8, rir: 2 },
    { weightKg: 100, reps: 7, rir: 1 },
    { weightKg: 100, reps: 7, rir: 1 },
  ],
];

export async function provisionGuestDemo(): Promise<IssuedAuthBundle> {
  const now = new Date();

  // Opportunistic cleanup of expired demo users (cascades routines/sessions/sets/PRs)
  await db.delete(users).where(and(eq(users.isDemo, true), lt(users.demoExpiresAt, now)));

  const demoUuid = crypto.randomUUID();
  const demoEmail = `demo_${demoUuid}@demo.kilo.local`;
  const demoExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  return db.transaction(async (tx) => {
    const [demoUser] = await tx
      .insert(users)
      .values({
        email: demoEmail,
        // Demo accounts authenticate exclusively via 1-click provisioning + tokens
        passwordHash: `demo_disabled_${demoUuid}`,
        unitPref: 'kg',
        hasCompletedOnboarding: true,
        isDemo: true,
        demoExpiresAt,
      })
      .returning();

    if (!demoUser) {
      throw new Error('Failed to create demo user');
    }

    const globalRows = await tx
      .select({ id: exercises.id, name: exercises.name })
      .from(exercises)
      .where(and(isNull(exercises.userId), inArray(exercises.name, [...DEMO_EXERCISE_NAMES])));

    const exIdByName = new Map<DemoExerciseName, string>();
    for (const row of globalRows) {
      exIdByName.set(row.name as DemoExerciseName, row.id);
    }

    const getExId = (name: DemoExerciseName): string => {
      const id = exIdByName.get(name);
      if (!id) {
        throw new Error(`Required seeded exercise missing: ${name}`);
      }
      return id;
    };

    const [upperRoutine, lowerRoutine] = await tx
      .insert(routines)
      .values([
        {
          userId: demoUser.id,
          name: 'Upper A',
          notes: 'Strength-focused upper body push/pull with Double & Dynamic progression.',
        },
        {
          userId: demoUser.id,
          name: 'Lower A',
          notes: 'Quad & posterior-chain foundation.',
        },
      ])
      .returning();

    if (!upperRoutine || !lowerRoutine) {
      throw new Error('Failed to create demo routines');
    }

    await tx.insert(routineExercises).values([
      {
        routineId: upperRoutine.id,
        exerciseId: getExId('Barbell Bench Press'),
        sortOrder: 0,
        targetSets: 3,
        repMin: 6,
        repMax: 8,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 180,
      },
      {
        routineId: upperRoutine.id,
        exerciseId: getExId('Barbell Row'),
        sortOrder: 1,
        targetSets: 3,
        repMin: 8,
        repMax: 10,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        routineId: upperRoutine.id,
        exerciseId: getExId('Overhead Press'),
        sortOrder: 2,
        targetSets: 3,
        repMin: 6,
        repMax: 8,
        progressionModel: 'DYNAMIC',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        routineId: upperRoutine.id,
        exerciseId: getExId('Lat Pulldown'),
        sortOrder: 3,
        targetSets: 3,
        repMin: 8,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 120,
      },
      {
        routineId: upperRoutine.id,
        exerciseId: getExId('Dumbbell Lateral Raise'),
        sortOrder: 4,
        targetSets: 3,
        repMin: 12,
        repMax: 15,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 1.25,
        restSeconds: 90,
      },
      {
        routineId: lowerRoutine.id,
        exerciseId: getExId('Barbell Back Squat'),
        sortOrder: 0,
        targetSets: 3,
        repMin: 5,
        repMax: 8,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 180,
      },
      {
        routineId: lowerRoutine.id,
        exerciseId: getExId('Romanian Deadlift'),
        sortOrder: 1,
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        routineId: lowerRoutine.id,
        exerciseId: getExId('Leg Press'),
        sortOrder: 2,
        targetSets: 3,
        repMin: 10,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 5.0,
        restSeconds: 120,
      },
      {
        routineId: lowerRoutine.id,
        exerciseId: getExId('Lying Leg Curl'),
        sortOrder: 3,
        targetSets: 3,
        repMin: 10,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 90,
      },
      {
        routineId: lowerRoutine.id,
        exerciseId: getExId('Standing Calf Raise'),
        sortOrder: 4,
        targetSets: 3,
        repMin: 12,
        repMax: 15,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 5.0,
        restSeconds: 60,
      },
    ]);

    // Seed 8 weeks (16 completed sessions: 8 Upper A, 8 Lower A)
    const setRows: Array<typeof workoutSets.$inferInsert> = [];
    const dayMs = 24 * 60 * 60 * 1000;

    for (let week = 0; week < 8; week++) {
      const upperDaysAgo = (7 - week) * 7 + 3;
      const upperStart = new Date(now.getTime() - upperDaysAgo * dayMs - 75 * 60 * 1000);
      const upperEnd = new Date(now.getTime() - upperDaysAgo * dayMs);

      const [upperSession] = await tx
        .insert(workoutSessions)
        .values({
          userId: demoUser.id,
          routineId: upperRoutine.id,
          name: 'Upper A',
          startedAt: upperStart,
          completedAt: upperEnd,
          isDeload: false,
          notes: week === 7 ? 'Bench felt locked in — ready to bump next session.' : null,
        })
        .returning();

      if (!upperSession) throw new Error('Failed to insert demo Upper A session');

      const benchSets = UPPER_BENCH_PROGRESSION[week] ?? UPPER_BENCH_PROGRESSION[0];
      const rowSets = UPPER_ROW_PROGRESSION[week] ?? UPPER_ROW_PROGRESSION[0];
      const ohpSets = UPPER_OHP_PROGRESSION[week] ?? UPPER_OHP_PROGRESSION[0];

      // Include a warmup set on Bench Press
      setRows.push({
        sessionId: upperSession.id,
        userId: demoUser.id,
        exerciseId: getExId('Barbell Bench Press'),
        setNumber: 1,
        setType: 'warmup',
        weightKg: 40,
        reps: 8,
        rir: null,
        estimated1rmKg: null,
        completedAt: new Date(upperStart.getTime() + 5 * 60 * 1000),
      });

      const addExerciseSets = (
        sessionId: string,
        exerciseName: DemoExerciseName,
        planned: PlannedSetSpec[],
        baseOffsetMin: number,
        sessionStart: Date,
      ) => {
        planned.forEach((spec, idx) => {
          const ts = new Date(sessionStart.getTime() + (baseOffsetMin + idx * 3) * 60 * 1000);
          setRows.push({
            sessionId,
            userId: demoUser.id,
            exerciseId: getExId(exerciseName),
            setNumber: idx + 1,
            setType: 'working',
            weightKg: spec.weightKg,
            reps: spec.reps,
            rir: spec.rir,
            jointDiscomfort: spec.jointDiscomfort ?? false,
            estimated1rmKg: calculateGuardedE1rm(spec.weightKg, spec.reps, 'working'),
            completedAt: ts,
          });
        });
      };

      if (benchSets)
        addExerciseSets(upperSession.id, 'Barbell Bench Press', benchSets, 8, upperStart);
      if (rowSets) addExerciseSets(upperSession.id, 'Barbell Row', rowSets, 18, upperStart);
      if (ohpSets) addExerciseSets(upperSession.id, 'Overhead Press', ohpSets, 28, upperStart);

      const latWeight = 55 + Math.floor(week / 3) * 2.5;
      const latReps = 9 + (week % 3);
      addExerciseSets(
        upperSession.id,
        'Lat Pulldown',
        [
          { weightKg: latWeight, reps: latReps, rir: 2 },
          { weightKg: latWeight, reps: latReps, rir: 1 },
          { weightKg: latWeight, reps: Math.max(8, latReps - 1), rir: 1 },
        ],
        38,
        upperStart,
      );

      // Lateral Raises in 13-15 rep range (demonstrates guarded e1RM === null for >12 reps)
      const latRaiseWeight = week < 4 ? 10 : 11.25;
      addExerciseSets(
        upperSession.id,
        'Dumbbell Lateral Raise',
        [
          { weightKg: latRaiseWeight, reps: 15, rir: 1 },
          { weightKg: latRaiseWeight, reps: 14, rir: 1 },
          { weightKg: latRaiseWeight, reps: 13, rir: 1 },
        ],
        46,
        upperStart,
      );

      // Additional "My Lifts" progression seeded across the same 8 weeks
      const preacherWeight = week < 2 ? 15 : week < 5 ? 17.5 : 20;
      const preacherReps = week === 7 ? [12, 11, 10] : [10 + (week % 2), 10, 9];
      addExerciseSets(
        upperSession.id,
        'EZ-Bar Preacher Curl',
        preacherReps.map((reps, i) => ({
          weightKg: preacherWeight,
          reps,
          rir: i === 0 ? 2 : 1,
        })),
        52,
        upperStart,
      );

      const machinePressWeight = 50 + Math.floor(week / 2) * 2.5;
      const machinePressReps = week === 7 ? [12, 12, 12] : [10, 10, 9];
      addExerciseSets(
        upperSession.id,
        'Machine Chest Press',
        machinePressReps.map((reps, i) => ({
          weightKg: machinePressWeight,
          reps,
          rir: i === 0 ? 2 : 1,
        })),
        58,
        upperStart,
      );

      // Single-Arm Cable Triceps Extension: hits repMax on week 7 WITH jointDiscomfort -> JOINT_CAUTION_CUE
      const tricepWeight = week < 4 ? 10 : 12.5;
      const tricepReps = week === 7 ? [12, 12, 12] : [10 + (week % 3), 10, 10];
      addExerciseSets(
        upperSession.id,
        'Single-Arm Cable Triceps Extension',
        tricepReps.map((reps) => ({
          weightKg: tricepWeight,
          reps,
          rir: 1,
          jointDiscomfort: week === 7,
        })),
        64,
        upperStart,
      );

      // Lower A session 2 days after Upper A
      const lowerDaysAgo = Math.max(1, upperDaysAgo - 2);
      const lowerStart = new Date(now.getTime() - lowerDaysAgo * dayMs - 65 * 60 * 1000);
      const lowerEnd = new Date(now.getTime() - lowerDaysAgo * dayMs);

      const [lowerSession] = await tx
        .insert(workoutSessions)
        .values({
          userId: demoUser.id,
          routineId: lowerRoutine.id,
          name: 'Lower A',
          startedAt: lowerStart,
          completedAt: lowerEnd,
          isDeload: false,
          notes: null,
        })
        .returning();

      if (!lowerSession) throw new Error('Failed to insert demo Lower A session');

      const squatSets = SQUAT_PROGRESSION[week] ?? SQUAT_PROGRESSION[0];
      if (squatSets)
        addExerciseSets(lowerSession.id, 'Barbell Back Squat', squatSets, 8, lowerStart);

      const rdlWeight = 85 + Math.floor(week / 2) * 2.5;
      addExerciseSets(
        lowerSession.id,
        'Romanian Deadlift',
        [
          { weightKg: rdlWeight, reps: 8 + (week % 2), rir: 2 },
          { weightKg: rdlWeight, reps: 8 + (week % 2), rir: 1 },
          { weightKg: rdlWeight, reps: 8, rir: 1 },
        ],
        18,
        lowerStart,
      );

      const legPressWeight = 140 + Math.floor(week / 2) * 5;
      addExerciseSets(
        lowerSession.id,
        'Leg Press',
        [
          { weightKg: legPressWeight, reps: 11, rir: 2 },
          { weightKg: legPressWeight, reps: 11, rir: 1 },
          { weightKg: legPressWeight, reps: 10, rir: 1 },
        ],
        28,
        lowerStart,
      );

      const curlWeight = 40 + Math.floor(week / 3) * 2.5;
      addExerciseSets(
        lowerSession.id,
        'Lying Leg Curl',
        [
          { weightKg: curlWeight, reps: 11, rir: 2 },
          { weightKg: curlWeight, reps: 10, rir: 1 },
          { weightKg: curlWeight, reps: 10, rir: 1 },
        ],
        38,
        lowerStart,
      );

      const calfWeight = 70 + Math.floor(week / 2) * 5;
      addExerciseSets(
        lowerSession.id,
        'Standing Calf Raise',
        [
          { weightKg: calfWeight, reps: 14, rir: 1 },
          { weightKg: calfWeight, reps: 14, rir: 1 },
          { weightKg: calfWeight, reps: 13, rir: 1 },
        ],
        46,
        lowerStart,
      );

      const abCrunchWeight = 35 + Math.floor(week / 2) * 2.5;
      addExerciseSets(
        lowerSession.id,
        'Seated Ab Crunch Machine',
        [
          { weightKg: abCrunchWeight, reps: 14, rir: 2 },
          { weightKg: abCrunchWeight, reps: 13, rir: 1 },
          { weightKg: abCrunchWeight, reps: 12, rir: 1 },
        ],
        54,
        lowerStart,
      );
    }

    await tx.insert(workoutSets).values(setRows);

    // Pin 12 regular "My Lifts" so Hiring Managers land on a lived-in home screen immediately
    await tx.insert(userPinnedExercises).values([
      {
        userId: demoUser.id,
        exerciseId: getExId('Barbell Bench Press'),
        sortOrder: 0,
        targetSets: 3,
        repMin: 6,
        repMax: 8,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 180,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('EZ-Bar Preacher Curl'),
        sortOrder: 1,
        targetSets: 3,
        repMin: 10,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 90,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Machine Chest Press'),
        sortOrder: 2,
        targetSets: 3,
        repMin: 8,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 120,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Barbell Row'),
        sortOrder: 3,
        targetSets: 3,
        repMin: 8,
        repMax: 10,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Single-Arm Cable Triceps Extension'),
        sortOrder: 4,
        targetSets: 3,
        repMin: 10,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 1.25,
        restSeconds: 90,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Overhead Press'),
        sortOrder: 5,
        targetSets: 3,
        repMin: 6,
        repMax: 8,
        progressionModel: 'DYNAMIC',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Lat Pulldown'),
        sortOrder: 6,
        targetSets: 3,
        repMin: 8,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 120,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Dumbbell Lateral Raise'),
        sortOrder: 7,
        targetSets: 3,
        repMin: 12,
        repMax: 15,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 1.25,
        restSeconds: 90,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Barbell Back Squat'),
        sortOrder: 8,
        targetSets: 3,
        repMin: 5,
        repMax: 8,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 180,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Romanian Deadlift'),
        sortOrder: 9,
        targetSets: 3,
        repMin: 6,
        repMax: 10,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 150,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Lying Leg Curl'),
        sortOrder: 10,
        targetSets: 3,
        repMin: 10,
        repMax: 12,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 90,
      },
      {
        userId: demoUser.id,
        exerciseId: getExId('Seated Ab Crunch Machine'),
        sortOrder: 11,
        targetSets: 3,
        repMin: 12,
        repMax: 15,
        progressionModel: 'DOUBLE',
        weightIncrementKg: 2.5,
        restSeconds: 60,
      },
    ]);

    const allDemoExerciseIds = [...exIdByName.values()];
    await recomputeExercisePrs(tx, demoUser.id, allDemoExerciseIds);

    return issueSessionTokens(tx, demoUser);
  });
}
