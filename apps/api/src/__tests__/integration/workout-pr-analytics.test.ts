import crypto from 'node:crypto';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { db, pool } from '../../db/index.js';
import { users } from '../../db/schema.js';

const app = createApp();
const createdUserIds: string[] = [];

let accessToken = '';
let benchId = '';
let lateralRaiseId = '';

beforeAll(async () => {
  const email = `workout_pr_${crypto.randomUUID()}@kilo.test`;
  const regRes = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'StrongPassword123!' });

  expect(regRes.status).toBe(201);
  createdUserIds.push(regRes.body.data.user.id);
  accessToken = regRes.body.data.accessToken;

  const exRes = await request(app)
    .get('/api/v1/exercises')
    .set('Authorization', `Bearer ${accessToken}`);
  expect(exRes.status).toBe(200);

  const bench = exRes.body.data.find((e: { name: string }) => e.name === 'Barbell Bench Press');
  const lateral = exRes.body.data.find(
    (e: { name: string }) => e.name === 'Dumbbell Lateral Raise',
  );
  expect(bench).toBeDefined();
  expect(lateral).toBeDefined();
  benchId = bench.id;
  lateralRaiseId = lateral.id;
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await pool.end();
});

describe('Exercises, Routines, Sessions, PR Engine, and Analytics integration', () => {
  it('filters exercises and creates a custom exercise', async () => {
    const filtered = await request(app)
      .get('/api/v1/exercises?search=bench&muscle=chest&equipment=barbell')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.some((e: { name: string }) => e.name === 'Barbell Bench Press')).toBe(
      true,
    );

    const customName = `Landmine Press ${crypto.randomUUID().slice(0, 8)}`;
    const createRes = await request(app)
      .post('/api/v1/exercises')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: customName,
        primaryMuscle: 'shoulders',
        secondaryMuscles: ['chest', 'triceps'],
        equipment: 'barbell',
        defaultIncrementKg: 2.5,
        isCompound: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isCustom).toBe(true);
    expect(typeof createRes.body.data.defaultIncrementKg).toBe('number');
  });

  it('creates, updates, and soft-archives a routine', async () => {
    const createRes = await request(app)
      .post('/api/v1/routines')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Push Focus',
        notes: 'Test routine',
        exercises: [
          {
            exerciseId: benchId,
            sortOrder: 0,
            targetSets: 3,
            repMin: 6,
            repMax: 8,
            progressionModel: 'DOUBLE',
            weightIncrementKg: 2.5,
            restSeconds: 180,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    const routineId = createRes.body.data.id;
    expect(createRes.body.data.exercises[0].nextTarget.action).toBe('BASELINE');

    const updateRes = await request(app)
      .put(`/api/v1/routines/${routineId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Push Focus Updated',
        exercises: [
          {
            exerciseId: benchId,
            sortOrder: 0,
            targetSets: 4,
            repMin: 6,
            repMax: 8,
            progressionModel: 'DOUBLE',
            weightIncrementKg: 2.5,
            restSeconds: 180,
          },
        ],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Push Focus Updated');
    expect(updateRes.body.data.exercises[0].targetSets).toBe(4);

    const archiveRes = await request(app)
      .delete(`/api/v1/routines/${routineId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(archiveRes.status).toBe(200);

    const listRes = await request(app)
      .get('/api/v1/routines')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.body.data.some((r: { id: string }) => r.id === routineId)).toBe(false);
  });

  it('performs idempotent set upserts, awards transactional PRs, respects >12 rep e1RM guard, and recomputes PRs on session deletion', async () => {
    const t1 = '2026-11-01T10:00:00.000Z';
    const t2 = '2026-11-08T10:00:00.000Z';
    const t3 = '2026-11-15T10:00:00.000Z';

    // Session 1: 80kg x 5 bench + 10kg x 15 lateral raise (>12 reps => e1RM null)
    const s1Res = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Session 1', startedAt: t1 });
    expect(s1Res.status).toBe(201);
    const s1Id = s1Res.body.data.id;

    const setId1 = crypto.randomUUID();
    const setId2 = crypto.randomUUID();
    const setsPayload = {
      sets: [
        {
          id: setId1,
          exerciseId: benchId,
          setNumber: 1,
          setType: 'working',
          weightKg: 80,
          reps: 5,
          rir: 2,
          completedAt: t1,
        },
        {
          id: setId2,
          exerciseId: lateralRaiseId,
          setNumber: 1,
          setType: 'working',
          weightKg: 10,
          reps: 15,
          rir: 1,
          completedAt: t1,
        },
      ],
    };

    // Call PUT twice to verify idempotency & numeric types
    const upsert1 = await request(app)
      .put(`/api/v1/sessions/${s1Id}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(setsPayload);
    expect(upsert1.status).toBe(200);

    const upsert2 = await request(app)
      .put(`/api/v1/sessions/${s1Id}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(setsPayload);
    expect(upsert2.status).toBe(200);
    expect(upsert2.body.data.sets).toHaveLength(2);
    const latSet = upsert2.body.data.sets.find(
      (s: { exerciseId: string }) => s.exerciseId === lateralRaiseId,
    );
    expect(typeof latSet.weightKg).toBe('number');
    expect(latSet.estimated1rmKg).toBeNull();

    const complete1 = await request(app)
      .post(`/api/v1/sessions/${s1Id}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ completedAt: t1 });
    expect(complete1.status).toBe(200);
    expect(complete1.body.data.totalVolumeKg).toBe(80 * 5 + 10 * 15);
    // Lateral raise (15 reps) must only get WEIGHT_PR, never E1RM_PR
    const lateralPrs = complete1.body.data.newPersonalRecords.filter(
      (p: { exerciseId: string }) => p.exerciseId === lateralRaiseId,
    );
    expect(lateralPrs.map((p: { recordType: string }) => p.recordType)).toEqual(['WEIGHT_PR']);

    // Session 2: 100kg x 5 bench -> WEIGHT_PR (100) + E1RM_PR (116.67)
    const s2Res = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Session 2', startedAt: t2 });
    const s2Id = s2Res.body.data.id;

    await request(app)
      .put(`/api/v1/sessions/${s2Id}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        sets: [
          {
            exerciseId: benchId,
            setNumber: 1,
            setType: 'working',
            weightKg: 100,
            reps: 5,
            rir: 1,
            completedAt: t2,
          },
        ],
      });

    const complete2 = await request(app)
      .post(`/api/v1/sessions/${s2Id}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ completedAt: t2 });
    expect(complete2.status).toBe(200);
    const s2PrTypes = complete2.body.data.newPersonalRecords.map(
      (p: { recordType: string }) => p.recordType,
    );
    expect(s2PrTypes).toContain('WEIGHT_PR');
    expect(s2PrTypes).toContain('E1RM_PR');

    // Session 3: 90kg x 6 bench -> REP_PR (beats 80x5? Wait: prior 100x5 exists at >= 90kg, 6 > 5 -> REP_PR!), NOT WEIGHT_PR while Session 2 exists
    const s3Res = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Session 3', startedAt: t3 });
    const s3Id = s3Res.body.data.id;

    await request(app)
      .put(`/api/v1/sessions/${s3Id}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        sets: [
          {
            exerciseId: benchId,
            setNumber: 1,
            setType: 'working',
            weightKg: 90,
            reps: 6,
            rir: 2,
            completedAt: t3,
          },
        ],
      });

    const complete3 = await request(app)
      .post(`/api/v1/sessions/${s3Id}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ completedAt: t3 });
    expect(complete3.status).toBe(200);
    const s3PrTypes = complete3.body.data.newPersonalRecords.map(
      (p: { recordType: string }) => p.recordType,
    );
    expect(s3PrTypes).toEqual(['REP_PR']);

    // Delete Session 2 -> Session 3 (90kg x 6) must be transactionally promoted to WEIGHT_PR (90) and E1RM_PR (108)
    const deleteRes = await request(app)
      .delete(`/api/v1/sessions/${s2Id}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.recomputedExerciseIds).toContain(benchId);

    const analyticsRes = await request(app)
      .get(`/api/v1/analytics/exercises/${benchId}?range=all`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.points).toHaveLength(2);
    expect(analyticsRes.body.data.records.weightPr.value).toBe(90);
    expect(analyticsRes.body.data.records.e1rmPr.value).toBe(108);

    const historyRes = await request(app)
      .get(`/api/v1/exercises/${benchId}/history`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data).toHaveLength(2);

    const volumeRes = await request(app)
      .get('/api/v1/analytics/muscle-volume?weeks=8')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(volumeRes.status).toBe(200);
    expect(volumeRes.body.data.weeklyBreakdown).toHaveLength(8);
  });

  it('prunes deleted sets on PUT /sessions/:id/sets, enforces cross-user IDOR isolation, and handles backdated completion PR recomputation', async () => {
    // 1. Prune removed sets on subsequent PUT /sessions/:id/sets sync
    const draftRes = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Prune Test', startedAt: '2026-10-01T10:00:00.000Z' });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.id;

    const id1 = crypto.randomUUID();
    const id2 = crypto.randomUUID();
    await request(app)
      .put(`/api/v1/sessions/${draftId}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        sets: [
          { id: id1, exerciseId: benchId, setNumber: 1, setType: 'working', weightKg: 60, reps: 5 },
          { id: id2, exerciseId: benchId, setNumber: 2, setType: 'working', weightKg: 60, reps: 5 },
        ],
      });

    const prunedRes = await request(app)
      .put(`/api/v1/sessions/${draftId}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        sets: [
          { id: id1, exerciseId: benchId, setNumber: 1, setType: 'working', weightKg: 60, reps: 5 },
        ],
      });
    expect(prunedRes.status).toBe(200);
    expect(prunedRes.body.data.sets).toHaveLength(1);
    expect(prunedRes.body.data.sets[0].id).toBe(id1);

    // 2. Backdated session completion: completing an earlier heavier session removes invalid later WEIGHT_PR
    await request(app)
      .put(`/api/v1/sessions/${draftId}/sets`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        sets: [
          {
            id: id1,
            exerciseId: benchId,
            setNumber: 1,
            setType: 'working',
            weightKg: 95,
            reps: 5,
            completedAt: '2026-10-01T10:05:00.000Z',
          },
        ],
      });
    const backdatedComplete = await request(app)
      .post(`/api/v1/sessions/${draftId}/complete`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ completedAt: '2026-10-01T10:30:00.000Z' });
    expect(backdatedComplete.status).toBe(200);

    const benchAnalyticsAfterBackdate = await request(app)
      .get(`/api/v1/analytics/exercises/${benchId}?range=all`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(benchAnalyticsAfterBackdate.status).toBe(200);
    expect(benchAnalyticsAfterBackdate.body.data.records.weightPr.value).toBe(95);

    // 3. Cross-user IDOR isolation
    const userBEmail = `idor_b_${crypto.randomUUID()}@kilo.test`;
    const userBReg = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Type', 'mobile')
      .send({ email: userBEmail, password: 'StrongPassword123!' });
    expect(userBReg.status).toBe(201);
    createdUserIds.push(userBReg.body.data.user.id);
    const tokenB = userBReg.body.data.accessToken;

    // Create a routine and custom exercise owned by User A
    const customName = `Secret UserA Lift ${crypto.randomUUID().slice(0, 6)}`;
    await request(app)
      .post('/api/v1/exercises')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: customName,
        primaryMuscle: 'back',
        equipment: 'cable',
      });

    const routineARes = await request(app)
      .post('/api/v1/routines')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'User A Private Routine',
        exercises: [{ exerciseId: benchId, sortOrder: 0 }],
      });
    const routineAId = routineARes.body.data.id;

    // User B cannot see User A's custom exercise
    const userBExercises = await request(app)
      .get('/api/v1/exercises')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(userBExercises.body.data.some((e: { name: string }) => e.name === customName)).toBe(
      false,
    );

    // User B gets 404 on User A's routine and session
    expect(
      (
        await request(app)
          .get(`/api/v1/routines/${routineAId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/v1/routines/${routineAId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/sessions/${draftId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .put(`/api/v1/sessions/${draftId}/sets`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ sets: [] })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/v1/sessions/${draftId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
  });
});
