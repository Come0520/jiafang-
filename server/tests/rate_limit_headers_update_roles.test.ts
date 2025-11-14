import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('rate limit headers on admin update roles', () => {
  it('exposes RateLimit headers when updating roles', async () => {
    const token = await loginAdmin();
    const uname = `rlu_${Date.now()}`;

    // create a user first
    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: uname, password: 'pass123456', roles: ['operator'] });
    expect(created.status).toBe(201);

    // update roles and check headers
    const updated = await request(app)
      .patch(`/api/users/${uname}/roles`)
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['admin'] });
    expect(updated.status).toBe(200);
    const limit = Number(updated.headers['ratelimit-limit']);
    const remaining = Number(updated.headers['ratelimit-remaining']);
    expect(Number.isNaN(limit)).toBe(false);
    expect(limit).toBeGreaterThan(0);
    expect(Number.isNaN(remaining)).toBe(false);
    expect(remaining).toBeGreaterThanOrEqual(0);
  });
});