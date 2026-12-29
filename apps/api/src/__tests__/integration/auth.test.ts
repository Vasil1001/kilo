import crypto from 'node:crypto';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { db, pool } from '../../db/index.js';
import { users } from '../../db/schema.js';

const app = createApp();
const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await pool.end();
});

describe('Auth & 1-Click Guest Demo integration', () => {
  it('registers, rejects duplicates, logs in with mobile Bearer tokens, and updates unitPref', async () => {
    const email = `auth_test_${crypto.randomUUID()}@kilo.test`;
    const password = 'StrongPassword123!';

    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Type', 'mobile')
      .send({ email, password, unitPref: 'kg' });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe(email.toLowerCase());
    expect(typeof regRes.body.data.accessToken).toBe('string');
    expect(typeof regRes.body.data.refreshToken).toBe('string');
    createdUserIds.push(regRes.body.data.user.id);

    const dupRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email, password, unitPref: 'kg' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Type', 'mobile')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    const { accessToken } = loginRes.body.data;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.unitPref).toBe('kg');

    const patchRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ unitPref: 'lb' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.unitPref).toBe('lb');
  });

  it('rotates refresh tokens and revokes entire family on token reuse', async () => {
    const email = `reuse_test_${crypto.randomUUID()}@kilo.test`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Type', 'mobile')
      .send({ email, password: 'StrongPassword123!' });

    expect(regRes.status).toBe(201);
    createdUserIds.push(regRes.body.data.user.id);
    const token1 = regRes.body.data.refreshToken as string;

    // First rotation succeeds -> issues token2 and revokes token1
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Type', 'mobile')
      .send({ refreshToken: token1 });
    expect(refresh1.status).toBe(200);
    const token2 = refresh1.body.data.refreshToken as string;
    expect(token2).not.toBe(token1);

    // Replaying revoked token1 triggers family-wide revocation
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Type', 'mobile')
      .send({ refreshToken: token1 });
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Previously valid token2 in the same family must now also be rejected!
    const compromisedFollowup = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Type', 'mobile')
      .send({ refreshToken: token2 });
    expect(compromisedFollowup.status).toBe(401);
  });

  it('supports cookie-based web auth and logout', async () => {
    const email = `cookie_test_${crypto.randomUUID()}@kilo.test`;
    const agent = request.agent(app);

    const regRes = await agent
      .post('/api/v1/auth/register')
      .send({ email, password: 'StrongPassword123!' });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.accessToken).toBeUndefined();
    createdUserIds.push(regRes.body.data.user.id);

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(email.toLowerCase());

    const logoutRes = await agent.post('/api/v1/auth/logout').send({});
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.loggedOut).toBe(true);

    const afterLogout = await agent.get('/api/v1/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  it('POST /api/v1/auth/demo cleans up expired demo users and seeds 8 weeks with targets & plateau cue', async () => {
    const expiredDemoEmail = `demo_expired_${crypto.randomUUID()}@demo.kilo.local`;
    const [expiredUser] = await db
      .insert(users)
      .values({
        email: expiredDemoEmail,
        passwordHash: 'expired_demo',
        isDemo: true,
        demoExpiresAt: new Date(Date.now() - 60 * 60 * 1000),
      })
      .returning({ id: users.id });

    const demoRes = await request(app).post('/api/v1/auth/demo').set('X-Client-Type', 'mobile');

    expect(demoRes.status).toBe(201);
    const demoUser = demoRes.body.data.user;
    const accessToken = demoRes.body.data.accessToken as string;
    createdUserIds.push(demoUser.id);

    expect(demoUser.isDemo).toBe(true);
    expect(demoUser.hasCompletedOnboarding).toBe(true);
    expect(demoUser.email).toMatch(/^demo_.*@demo\.kilo\.local$/);

    // Verify pre-pinned My Lifts for instant lived-in demo landing
    const myLiftsRes = await request(app)
      .get('/api/v1/my-lifts')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(myLiftsRes.status).toBe(200);
    expect(myLiftsRes.body.data).toHaveLength(12);
    expect(
      myLiftsRes.body.data.every((lift: { lastSession: unknown }) => lift.lastSession !== null),
    ).toBe(true);
    expect(
      myLiftsRes.body.data.some(
        (lift: { nextTarget: { action: string } }) => lift.nextTarget.action === 'INCREASE_WEIGHT',
      ),
    ).toBe(true);
    expect(
      myLiftsRes.body.data.some((lift: { nextTarget: { cues: string[] } }) =>
        lift.nextTarget.cues.includes('PLATEAU_CUE'),
      ),
    ).toBe(true);
    expect(
      myLiftsRes.body.data.some((lift: { nextTarget: { cues: string[] } }) =>
        lift.nextTarget.cues.includes('JOINT_CAUTION_CUE'),
      ),
    ).toBe(true);

    // Expired demo user was opportunistically deleted
    if (expiredUser) {
      const remaining = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.id, [expiredUser.id]));
      expect(remaining).toHaveLength(0);
    }

    // Verify routines, active weight-bump target, and plateau cue
    const routinesRes = await request(app)
      .get('/api/v1/routines')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(routinesRes.status).toBe(200);
    expect(routinesRes.body.data).toHaveLength(2);

    const upperA = routinesRes.body.data.find((r: { name: string }) => r.name === 'Upper A');
    expect(upperA).toBeDefined();

    const upperDetailRes = await request(app)
      .get(`/api/v1/routines/${upperA.id}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(upperDetailRes.status).toBe(200);

    const bench = upperDetailRes.body.data.exercises.find(
      (e: { exerciseName: string }) => e.exerciseName === 'Barbell Bench Press',
    );
    expect(bench.nextTarget.action).toBe('INCREASE_WEIGHT');
    expect(bench.nextTarget.setTargets[0].weightKg).toBe(82.5);

    const row = upperDetailRes.body.data.exercises.find(
      (e: { exerciseName: string }) => e.exerciseName === 'Barbell Row',
    );
    expect(row.nextTarget.cues).toContain('PLATEAU_CUE');

    const summaryRes = await request(app)
      .get('/api/v1/analytics/summary')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totalCompletedSessions).toBe(16);
    expect(summaryRes.body.data.plateauAlerts.length).toBeGreaterThanOrEqual(1);
    expect(summaryRes.body.data.recentPersonalRecords.length).toBeGreaterThan(0);
    expect(summaryRes.body.data.systemicDeloadSuggested).toBe(true);

    // Demo accounts cannot be logged into via /auth/login and must return 401 (never 500)
    const demoLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: demoUser.email, password: 'any_password' });
    expect(demoLoginRes.status).toBe(401);
    expect(demoLoginRes.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
