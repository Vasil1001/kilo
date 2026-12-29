import crypto from 'node:crypto';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { db, pool } from '../../db/index.js';
import { users } from '../../db/schema.js';

const app = createApp();
const createdUserIds: string[] = [];

let tokenA = '';
let tokenB = '';
let machineChestPressId = '';
let singleArmTricepsId = '';
let abCrunchId = '';

beforeAll(async () => {
  const regA = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      email: `mylifts_a_${crypto.randomUUID()}@kilo.test`,
      password: 'StrongPassword123!',
    });
  expect(regA.status).toBe(201);
  createdUserIds.push(regA.body.data.user.id);
  tokenA = regA.body.data.accessToken;

  const regB = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({
      email: `mylifts_b_${crypto.randomUUID()}@kilo.test`,
      password: 'StrongPassword123!',
    });
  expect(regB.status).toBe(201);
  createdUserIds.push(regB.body.data.user.id);
  tokenB = regB.body.data.accessToken;

  const exRes = await request(app)
    .get('/api/v1/exercises')
    .set('Authorization', `Bearer ${tokenA}`);
  expect(exRes.status).toBe(200);

  const expectedNames = [
    'Machine Chest Press',
    'Single-Arm Cable Triceps Extension',
    'Seated Ab Crunch Machine',
    'Cable Wrist Curl (Inside / Flexion)',
    'Cable Wrist Curl (Outside / Extension)',
  ];

  for (const name of expectedNames) {
    const found = exRes.body.data.find((e: { name: string }) => e.name === name);
    expect(found, `Missing seeded exercise: ${name}`).toBeDefined();
  }

  machineChestPressId = exRes.body.data.find(
    (e: { name: string }) => e.name === 'Machine Chest Press',
  ).id;
  singleArmTricepsId = exRes.body.data.find(
    (e: { name: string }) => e.name === 'Single-Arm Cable Triceps Extension',
  ).id;
  abCrunchId = exRes.body.data.find(
    (e: { name: string }) => e.name === 'Seated Ab Crunch Machine',
  ).id;
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await pool.end();
});

describe('My Lifts, Onboarding, Exercise Overview, and Joint Discomfort integration', () => {
  it('pins lifts, updates onboarding flag, reorders lifts, and enforces IDOR isolation', async () => {
    const meBefore = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.data.hasCompletedOnboarding).toBe(false);

    const putRes = await request(app)
      .put('/api/v1/my-lifts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        lifts: [
          {
            exerciseId: machineChestPressId,
            targetSets: 3,
            repMin: 8,
            repMax: 12,
            weightIncrementKg: 2.5,
            restSeconds: 120,
          },
          {
            exerciseId: singleArmTricepsId,
            targetSets: 3,
            repMin: 10,
            repMax: 12,
            weightIncrementKg: 1.25,
            restSeconds: 90,
          },
          { exerciseId: abCrunchId },
        ],
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data).toHaveLength(3);
    expect(putRes.body.data.map((l: { exerciseId: string }) => l.exerciseId)).toEqual([
      machineChestPressId,
      singleArmTricepsId,
      abCrunchId,
    ]);

    const meAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(meAfter.status).toBe(200);
    expect(meAfter.body.data.hasCompletedOnboarding).toBe(true);

    // Reorder lifts
    const reorderRes = await request(app)
      .patch('/api/v1/my-lifts/reorder')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        exerciseIds: [abCrunchId, machineChestPressId, singleArmTricepsId],
      });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.data.map((l: { exerciseId: string }) => l.exerciseId)).toEqual([
      abCrunchId,
      machineChestPressId,
      singleArmTricepsId,
    ]);
    expect(reorderRes.body.data.map((l: { sortOrder: number }) => l.sortOrder)).toEqual([0, 1, 2]);

    // User B stays isolated
    const userBLifts = await request(app)
      .get('/api/v1/my-lifts')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(userBLifts.status).toBe(200);
    expect(userBLifts.body.data).toEqual([]);

    // User B cannot pin User A's private custom exercise
    const customRes = await request(app)
      .post('/api/v1/exercises')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: `UserA Only Lift ${crypto.randomUUID().slice(0, 6)}`,
        primaryMuscle: 'chest',
        equipment: 'machine',
      });
    expect(customRes.status).toBe(201);
    const customId = customRes.body.data.id as string;

    const badPin = await request(app)
      .put('/api/v1/my-lifts')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ lifts: [{ exerciseId: customId }] });
    expect(badPin.status).toBe(400);

    const overviewIdor = await request(app)
      .get(`/api/v1/exercises/${customId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(overviewIdor.status).toBe(404);

    // Onboarding skip via PATCH /api/v1/auth/me persists and rejects empty body
    const emptyPatch = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    const skipRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ hasCompletedOnboarding: true });
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data.hasCompletedOnboarding).toBe(true);

    const meBAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(meBAfter.status).toBe(200);
    expect(meBAfter.body.data.hasCompletedOnboarding).toBe(true);
  });

  it('persists jointDiscomfort, blocks weight bump on My Lifts & Exercise Overview, and returns swap alternatives', async () => {
    // 1. Complete session hitting repMax (12 reps) WITH jointDiscomfort: true
    const t1 = '2026-12-01T10:00:00.000Z';
    const s1 = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Quick Triceps', startedAt: t1 });
    expect(s1.status).toBe(201);
    const s1Id = s1.body.data.id as string;

    const putSets1 = await request(app)
      .put(`/api/v1/sessions/${s1Id}/sets`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sets: [1, 2, 3].map((n) => ({
          exerciseId: singleArmTricepsId,
          setNumber: n,
          setType: 'working',
          weightKg: 12.5,
          reps: 12,
          rir: 1,
          jointDiscomfort: true,
          completedAt: t1,
        })),
      });
    expect(putSets1.status).toBe(200);
    expect(putSets1.body.data.sets[0].jointDiscomfort).toBe(true);

    const complete1 = await request(app)
      .post(`/api/v1/sessions/${s1Id}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ completedAt: t1 });
    expect(complete1.status).toBe(200);

    // Overview must hold 12.5 kg with JOINT_CAUTION_CUE and include same-muscle alternatives
    const overview1 = await request(app)
      .get(`/api/v1/exercises/${singleArmTricepsId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(overview1.status).toBe(200);
    expect(overview1.body.data.isPinned).toBe(true);
    expect(overview1.body.data.lastSession.jointDiscomfort).toBe(true);
    expect(overview1.body.data.nextTarget.action).toBe('HOLD');
    expect(overview1.body.data.nextTarget.cues).toContain('JOINT_CAUTION_CUE');
    expect(overview1.body.data.nextTarget.setTargets[0].weightKg).toBe(12.5);
    expect(overview1.body.data.alternatives.length).toBeGreaterThan(0);
    expect(
      overview1.body.data.alternatives.every(
        (alt: { primaryMuscle: string; id: string }) =>
          alt.primaryMuscle === 'triceps' && alt.id !== singleArmTricepsId,
      ),
    ).toBe(true);

    // My Lifts must also reflect HOLD + JOINT_CAUTION_CUE
    const myLifts1 = await request(app)
      .get('/api/v1/my-lifts')
      .set('Authorization', `Bearer ${tokenA}`);
    const tricepLift1 = myLifts1.body.data.find(
      (l: { exerciseId: string }) => l.exerciseId === singleArmTricepsId,
    );
    expect(tricepLift1.nextTarget.action).toBe('HOLD');
    expect(tricepLift1.nextTarget.cues).toContain('JOINT_CAUTION_CUE');

    // 2. Follow-up session hitting repMax WITHOUT jointDiscomfort -> unlocks INCREASE_WEIGHT
    const t2 = '2026-12-08T10:00:00.000Z';
    const s2 = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Quick Triceps 2', startedAt: t2 });
    const s2Id = s2.body.data.id as string;

    await request(app)
      .put(`/api/v1/sessions/${s2Id}/sets`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sets: [1, 2, 3].map((n) => ({
          exerciseId: singleArmTricepsId,
          setNumber: n,
          setType: 'working',
          weightKg: 12.5,
          reps: 12,
          rir: 2,
          jointDiscomfort: false,
          completedAt: t2,
        })),
      });

    await request(app)
      .post(`/api/v1/sessions/${s2Id}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ completedAt: t2 });

    const overview2 = await request(app)
      .get(`/api/v1/exercises/${singleArmTricepsId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(overview2.status).toBe(200);
    expect(overview2.body.data.lastSession.jointDiscomfort).toBe(false);
    expect(overview2.body.data.nextTarget.action).toBe('INCREASE_WEIGHT');
    expect(overview2.body.data.nextTarget.cues).not.toContain('JOINT_CAUTION_CUE');
    expect(overview2.body.data.nextTarget.setTargets[0].weightKg).toBe(13.75);
  });

  it('groups same-visit quick-logs into one session and returns exercisesSummary', async () => {
    // 1. Quick-log Lift 1 (Machine Chest Press) -> creates completed session + initial PRs
    const ql1 = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        exerciseId: machineChestPressId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 60, reps: 10, jointDiscomfort: false },
          { setNumber: 2, setType: 'working', weightKg: 60, reps: 10, jointDiscomfort: false },
        ],
      });
    expect(ql1.status).toBe(200);
    const sessionId = ql1.body.data.session.id as string;
    expect(ql1.body.data.session.name).toBe('Machine Chest Press');
    expect(ql1.body.data.session.completedAt).toBeTruthy();
    expect(ql1.body.data.newPersonalRecords.length).toBeGreaterThan(0);
    expect(
      ql1.body.data.newPersonalRecords.every(
        (pr: { exerciseId: string }) => pr.exerciseId === machineChestPressId,
      ),
    ).toBe(true);

    // 2. Quick-log Lift 2 (Seated Ab Crunch Machine) immediately -> merges into SAME session
    const ql2 = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        exerciseId: abCrunchId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 40, reps: 12, jointDiscomfort: false },
          { setNumber: 2, setType: 'working', weightKg: 40, reps: 12, jointDiscomfort: false },
        ],
      });
    expect(ql2.status).toBe(200);
    expect(ql2.body.data.session.id).toBe(sessionId);
    expect(ql2.body.data.session.name).toBe('Quick Workout');
    expect(ql2.body.data.sets).toHaveLength(4);
    expect(ql2.body.data.newPersonalRecords.length).toBeGreaterThan(0);
    expect(
      ql2.body.data.newPersonalRecords.every(
        (pr: { exerciseId: string }) => pr.exerciseId === abCrunchId,
      ),
    ).toBe(true);

    // 3. Re-saving Lift 1 with identical sets updates in place without clobbering Lift 2 or duplicating PRs
    const ql1Repeat = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        exerciseId: machineChestPressId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 60, reps: 10, jointDiscomfort: false },
          { setNumber: 2, setType: 'working', weightKg: 60, reps: 10, jointDiscomfort: false },
        ],
      });
    expect(ql1Repeat.status).toBe(200);
    expect(ql1Repeat.body.data.session.id).toBe(sessionId);
    expect(ql1Repeat.body.data.sets).toHaveLength(4);
    expect(ql1Repeat.body.data.newPersonalRecords).toEqual([]);

    // 4. GET /sessions returns exercisesSummary containing both lifts
    const listRes = await request(app)
      .get('/api/v1/sessions?status=completed&limit=10')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    const groupedSession = listRes.body.data.find((s: { id: string }) => s.id === sessionId);
    expect(groupedSession).toBeDefined();
    expect(groupedSession.exercisesSummary).toHaveLength(2);

    const chestSummary = groupedSession.exercisesSummary.find(
      (e: { exerciseId: string }) => e.exerciseId === machineChestPressId,
    );
    const abSummary = groupedSession.exercisesSummary.find(
      (e: { exerciseId: string }) => e.exerciseId === abCrunchId,
    );
    expect(chestSummary.workingSetsCount).toBe(2);
    expect(chestSummary.sets).toEqual([
      { weightKg: 60, reps: 10 },
      { weightKg: 60, reps: 10 },
    ]);
    expect(abSummary.workingSetsCount).toBe(2);
    expect(abSummary.sets).toEqual([
      { weightKg: 40, reps: 12 },
      { weightKg: 40, reps: 12 },
    ]);
  });

  it('enforces quick-log sessionId ownership, isolates routine sessions, guards deload PRs, and validates reorder sets', async () => {
    // 1. Reorder validation: duplicate IDs and mismatched ID set return 400
    const dupReorder = await request(app)
      .patch('/api/v1/my-lifts/reorder')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ exerciseIds: [machineChestPressId, machineChestPressId] });
    expect(dupReorder.status).toBe(400);
    expect(dupReorder.body.error.code).toBe('DUPLICATE_PINNED_EXERCISE');

    const mismatchReorder = await request(app)
      .patch('/api/v1/my-lifts/reorder')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ exerciseIds: [machineChestPressId] });
    expect(mismatchReorder.status).toBe(400);
    expect(mismatchReorder.body.error.code).toBe('INVALID_REORDER_SET');

    // 2. Create and complete a routine-backed session for User B
    const routineRes = await request(app)
      .post('/api/v1/routines')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Upper Routine',
        exercises: [
          {
            exerciseId: machineChestPressId,
            sortOrder: 0,
            targetSets: 3,
            repMin: 8,
            repMax: 12,
            progressionModel: 'DOUBLE',
            weightIncrementKg: 2.5,
            restSeconds: 120,
          },
        ],
      });
    expect(routineRes.status).toBe(201);
    const routineId = routineRes.body.data.id as string;

    const routineSessionStart = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Upper Routine', routineId });
    expect(routineSessionStart.status).toBe(201);
    const routineSessionId = routineSessionStart.body.data.id as string;

    await request(app)
      .put(`/api/v1/sessions/${routineSessionId}/sets`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        sets: [
          {
            exerciseId: machineChestPressId,
            setNumber: 1,
            setType: 'working',
            weightKg: 50,
            reps: 10,
            jointDiscomfort: false,
          },
        ],
      });

    const routineComplete = await request(app)
      .post(`/api/v1/sessions/${routineSessionId}/complete`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    expect(routineComplete.status).toBe(200);
    const originalCompletedAt = routineComplete.body.data.session.completedAt as string;

    // Quick-log right after routine completion must NOT reuse or rename the routine session
    const quickAfterRoutine = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        exerciseId: abCrunchId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 35, reps: 12, jointDiscomfort: false },
        ],
      });
    expect(quickAfterRoutine.status).toBe(200);
    expect(quickAfterRoutine.body.data.session.id).not.toBe(routineSessionId);
    expect(quickAfterRoutine.body.data.session.routineId).toBeNull();
    expect(quickAfterRoutine.body.data.session.name).toBe('Seated Ab Crunch Machine');

    const routineSessionCheck = await request(app)
      .get(`/api/v1/sessions/${routineSessionId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(routineSessionCheck.status).toBe(200);
    expect(routineSessionCheck.body.data.name).toBe('Upper Routine');
    expect(routineSessionCheck.body.data.completedAt).toBe(originalCompletedAt);
    expect(routineSessionCheck.body.data.sets).toHaveLength(1);

    // 3. Explicit sessionId IDOR: User A cannot quick-log into User B's session
    const idorQuickLog = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        exerciseId: abCrunchId,
        sessionId: quickAfterRoutine.body.data.session.id,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 45, reps: 12, jointDiscomfort: false },
        ],
      });
    expect(idorQuickLog.status).toBe(404);
    expect(idorQuickLog.body.error.code).toBe('SESSION_NOT_FOUND');

    // 4. Deload session guard: explicit deload session never awards PRs via quick-log
    const deloadStart = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Deload Day', isDeload: true });
    expect(deloadStart.status).toBe(201);
    const deloadSessionId = deloadStart.body.data.id as string;

    const deloadQuickLog = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        exerciseId: singleArmTricepsId,
        sessionId: deloadSessionId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 99, reps: 10, jointDiscomfort: false },
        ],
      });
    expect(deloadQuickLog.status).toBe(200);
    expect(deloadQuickLog.body.data.session.isDeload).toBe(true);
    expect(deloadQuickLog.body.data.newPersonalRecords).toEqual([]);

    // 5. Explicit historical sessionId preserves original completedAt timestamp
    const historicalTimestamp = '2026-11-15T09:30:00.000Z';
    const historicalStart = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Historical Session', startedAt: historicalTimestamp });
    expect(historicalStart.status).toBe(201);
    const historicalSessionId = historicalStart.body.data.id as string;

    const historicalComplete = await request(app)
      .post(`/api/v1/sessions/${historicalSessionId}/complete`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ completedAt: historicalTimestamp });
    expect(historicalComplete.status).toBe(200);

    const historicalQuickLog = await request(app)
      .post('/api/v1/sessions/quick-log')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        exerciseId: abCrunchId,
        sessionId: historicalSessionId,
        sets: [
          { setNumber: 1, setType: 'working', weightKg: 30, reps: 10, jointDiscomfort: false },
        ],
      });
    expect(historicalQuickLog.status).toBe(200);
    expect(historicalQuickLog.body.data.session.completedAt).toBe(historicalTimestamp);
    expect(historicalQuickLog.body.data.sets[0].completedAt).toBe(historicalTimestamp);
  });
});
