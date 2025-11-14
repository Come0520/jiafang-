import request from 'supertest';
import { app } from '../src/app';

async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('operator role route', () => {
  it('rejects without token', async () => {
    const res = await request(app).get('/api/operator/ping').send();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('rejects admin token for operator-only route', async () => {
    const adminToken = await login('admin', 'admin123');
    const res = await request(app).get('/api/operator/ping').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('allows operator token', async () => {
    const opToken = await login('operator', 'op123456');
    const res = await request(app).get('/api/operator/ping').set('Authorization', `Bearer ${opToken}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});