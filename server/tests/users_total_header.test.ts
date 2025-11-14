import request from 'supertest';
import { app } from '../src/app';

describe('users list total count header', () => {
  it('returns X-Total-Count matching filtered users', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const prefix = `tc_${Date.now()}`;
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
    const totalHeader = listAll.headers['x-total-count'];
    expect(totalHeader).toBeDefined();
    expect(Number(totalHeader)).toBeGreaterThanOrEqual(2);
    const names = listAll.body.map((u: any) => u.username);
    expect(names).toEqual(expect.arrayContaining([u1, u2]));

    const page1 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 1, limit: 1 });
    expect(page1.status).toBe(200);
    expect(Number(page1.headers['x-total-count'])).toBeGreaterThanOrEqual(2);
    expect(page1.body.length).toBe(1);

    const page2 = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, page: 2, limit: 1 });
    expect(page2.status).toBe(200);
    expect(Number(page2.headers['x-total-count'])).toBeGreaterThanOrEqual(2);
    expect(page2.body.length).toBe(1);
  });
});