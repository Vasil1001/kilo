import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { pool } from '../../db/index.js';

const app = createApp();

afterAll(async () => {
  await pool.end();
});

describe('System health and OpenAPI docs', () => {
  it('GET /api/v1/health returns 200 and connected database status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(typeof res.body.data.timestamp).toBe('string');
  });

  it('GET /openapi.json returns OpenAPI 3.1.0 spec covering core paths', async () => {
    const res = await request(app).get('/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(res.body.paths['/api/v1/auth/demo']).toBeDefined();
    expect(res.body.paths['/api/v1/my-lifts']).toBeDefined();
    expect(res.body.paths['/api/v1/my-lifts/reorder']).toBeDefined();
    expect(res.body.paths['/api/v1/exercises/{id}']).toBeDefined();
    expect(res.body.paths['/api/v1/sessions/quick-log']).toBeDefined();
    expect(res.body.paths['/api/v1/sessions/{id}/complete']).toBeDefined();
    expect(res.body.paths['/api/v1/analytics/summary']).toBeDefined();
  });

  it('GET /docs renders Scalar API Reference HTML', async () => {
    const res = await request(app).get('/docs');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text.toLowerCase()).toContain('scalar');
    expect(res.text).toContain('/openapi.json');
  });
});
