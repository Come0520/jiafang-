import request from 'supertest';
import { app } from '../src/app';

describe('audit logs advanced filters', () => {
  it('filters by userId, time range, and order=asc with format=object', async () => {
    // login as admin
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    // get admin id
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(me.status).toBe(200);
    const adminId = me.body.id as string;

    // generate logs
    const uname = `adv_${Date.now()}`;
    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: uname, password: 'p123456', roles: ['operator'] });
    expect(created.status).toBe(201);

    const updated = await request(app)
      .patch(`/api/users/${uname}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['admin'] });
    expect(updated.status).toBe(200);

    // narrow time range around now
    const now = new Date();
    const from = new Date(now.getTime() - 60 * 1000).toISOString();
    const to = new Date(now.getTime() + 60 * 1000).toISOString();

    // query with advanced filters
    const res = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ userId: adminId, targetType: 'user', targetId: uname, from, to, order: 'asc', format: 'object' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('items');
    expect(Array.isArray(res.body.items)).toBe(true);
    const actions = res.body.items.map((l: any) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['create_user', 'update_roles']));
    expect(Number(res.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    // pagination branch
    const page1 = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ targetType: 'user', targetId: uname, page: 1, limit: 1, order: 'asc', format: 'object' });
    expect(page1.status).toBe(200);
    expect(page1.body.items.length).toBe(1);
  });
});