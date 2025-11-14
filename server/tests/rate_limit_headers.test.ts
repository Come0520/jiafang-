import request from 'supertest';
import { app } from '../src/app';

describe('rate limit headers on login and admin ops', () => {
  it('exposes standard RateLimit headers on login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(res.status).toBe(200);
    // standard headers should be present
    const limit = Number(res.headers['ratelimit-limit']);
    const remaining = Number(res.headers['ratelimit-remaining']);
    expect(Number.isNaN(limit)).toBe(false);
    expect(limit).toBeGreaterThan(0);
    expect(Number.isNaN(remaining)).toBe(false);
    expect(remaining).toBeGreaterThanOrEqual(0);
  });

  it('exposes standard RateLimit headers on admin user creation', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: `rl_${Date.now()}`, password: 'pass123456', roles: ['operator'] });
    expect(res.status).toBe(201);
    const limit = Number(res.headers['ratelimit-limit']);
    const remaining = Number(res.headers['ratelimit-remaining']);
    expect(Number.isNaN(limit)).toBe(false);
    expect(limit).toBeGreaterThan(0);
    expect(Number.isNaN(remaining)).toBe(false);
    expect(remaining).toBeGreaterThanOrEqual(0);
  });
});