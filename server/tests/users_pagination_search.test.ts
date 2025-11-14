import request from 'supertest';
import { app } from '../src/app';

describe('users list pagination and search', () => {
  it('supports q filter and page/limit for admin', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const prefix = `ps_${Date.now()}`;
    const u1 = `${prefix}_1`;
    const u2 = `${prefix}_2`;

    const c1 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: u1, password: 'pass123456', roles: ['operator'] });
    expect(c1.status).toBe(201);

    const c2 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: u2, password: 'pass123456', roles: ['operator'] });
    expect(c2.status).toBe(201);

    const listAll = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix });
    expect(listAll.status).toBe(200);
    expect(Array.isArray(listAll.body)).toBe(true);
    const names = listAll.body.map((u: any) => u.username);
    expect(names).toEqual(expect.arrayContaining([u1, u2]));

    const page1 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 1, limit: 1 });
    expect(page1.status).toBe(200);
    expect(Array.isArray(page1.body)).toBe(true);
    expect(page1.body.length).toBe(1);
    // 因为按 createdAt desc 排序，后创建的 u2 应在前
    expect(page1.body[0].username).toBe(u2);

    const page2 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 2, limit: 1 });
    expect(page2.status).toBe(200);
    expect(Array.isArray(page2.body)).toBe(true);
    expect(page2.body.length).toBe(1);
    expect(page2.body[0].username).toBe(u1);
  });
});