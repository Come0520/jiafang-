import request from 'supertest';
import { app } from '../src/app';

describe('audit logs list endpoint', () => {
  it('requires admin auth', async () => {
    const res = await request(app).get('/api/audit/logs');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('lists logs with filters and supports pagination and format=object', async () => {
    // login as admin
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    // generate some logs via user actions
    const uname = `al_${Date.now()}`;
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

    // query logs for that user
    const listRes = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ targetType: 'user', targetId: uname });
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    const actions = listRes.body.map((l: any) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['create_user', 'update_roles']));
    expect(Number(listRes.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    // pagination + format=object
    const page1 = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ targetType: 'user', targetId: uname, page: 1, limit: 1, format: 'object' });
    expect(page1.status).toBe(200);
    expect(page1.body).toHaveProperty('items');
    expect(page1.body).toHaveProperty('total');
    expect(page1.body).toHaveProperty('page', 1);
    expect(page1.body).toHaveProperty('limit', 1);
    expect(Array.isArray(page1.body.items)).toBe(true);
    expect(page1.body.items.length).toBe(1);

    const page2 = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ targetType: 'user', targetId: uname, page: 2, limit: 1, format: 'object' });
    expect(page2.status).toBe(200);
    expect(page2.body.items.length).toBe(1);

    // filter by action
    const onlyCreate = await request(app)
      .get('/api/audit/logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ targetType: 'user', targetId: uname, action: 'create_user' });
    expect(onlyCreate.status).toBe(200);
    const actions2 = onlyCreate.body.map((l: any) => l.action);
    expect(actions2.every((a: string) => a === 'create_user')).toBe(true);
  });
});