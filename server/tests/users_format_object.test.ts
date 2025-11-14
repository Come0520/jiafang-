import request from 'supertest';
import { app } from '../src/app';

describe('users list format=object', () => {
  it('returns object with items/total/page/limit', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const prefix = `fo_${Date.now()}`;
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

    const page1 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 1, limit: 1, format: 'object' });
    expect(page1.status).toBe(200);
    expect(page1.body).toHaveProperty('items');
    expect(page1.body).toHaveProperty('total');
    expect(page1.body).toHaveProperty('page', 1);
    expect(page1.body).toHaveProperty('limit', 1);
    expect(Array.isArray(page1.body.items)).toBe(true);
    expect(page1.body.items.length).toBe(1);
    // 后创建的 u2 在第一页
    expect(page1.body.items[0].username).toBe(u2);
    expect(Number(page1.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    const page2 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 2, limit: 1, format: 'object' });
    expect(page2.status).toBe(200);
    expect(page2.body.page).toBe(2);
    expect(page2.body.limit).toBe(1);
    expect(Array.isArray(page2.body.items)).toBe(true);
    expect(page2.body.items.length).toBe(1);
    expect(page2.body.items[0].username).toBe(u1);
    expect(Number(page2.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    const listAll = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, format: 'object' });
    expect(listAll.status).toBe(200);
    expect(Array.isArray(listAll.body.items)).toBe(true);
    expect(listAll.body.total).toBeGreaterThanOrEqual(2);
    const names = listAll.body.items.map((u: any) => u.username);
    expect(names).toEqual(expect.arrayContaining([u1, u2]));
  });
});