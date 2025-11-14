import request from 'supertest';
import { app } from '../src/app';

async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('auth me endpoint', () => {
  it('rejects without token', async () => {
    const res = await request(app).get('/api/auth/me').send();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns user info for admin token', async () => {
    const token = await login('admin', 'admin123');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('admin');
    expect(Array.isArray(res.body.roles)).toBe(true);
    expect(res.body.roles).toContain('admin');
  });

  it('returns user info for operator token', async () => {
    const token = await login('operator', 'op123456');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('operator');
    expect(res.body.roles).toContain('operator');
  });
});