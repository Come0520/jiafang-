import request from 'supertest';
import { app } from '../src/app';

describe('users list time range filter', () => {
  it('filters by createdAt from/to range', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const prefix = `tr_${Date.now()}`;
    const u1 = `${prefix}_1`;
    const u2 = `${prefix}_2`;

    const c1 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: u1, password: 'pass123456', roles: ['operator'] });
    expect(c1.status).toBe(201);

    // 确保时间分界有明显间隔
    await new Promise((r) => setTimeout(r, 1000));
    const mid = new Date();

    const c2 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: u2, password: 'pass123456', roles: ['operator'] });
    expect(c2.status).toBe(201);

    // to 截止到 mid，只包含 u1
    const onlyU1 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, to: mid.toISOString() });
    expect(onlyU1.status).toBe(200);
    const namesTo = onlyU1.body.map((u: any) => u.username);
    expect(namesTo).toContain(u1);
    expect(namesTo).not.toContain(u2);
    expect(Number(onlyU1.headers['x-total-count'])).toBeGreaterThanOrEqual(1);

    // from 从 mid 开始，只包含 u2
    const onlyU2 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, from: mid.toISOString() });
    expect(onlyU2.status).toBe(200);
    const namesFrom = onlyU2.body.map((u: any) => u.username);
    expect(namesFrom).toContain(u2);
    expect(namesFrom).not.toContain(u1);
    expect(Number(onlyU2.headers['x-total-count'])).toBeGreaterThanOrEqual(1);
  });
});