import request from 'supertest';
import { app } from '../src/app';

describe('users list role filter and sorting', () => {
  it('filters by role and supports sort/order', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const prefix = `rs_${Date.now()}`;
    const op1 = `${prefix}_op1`;
    const adm1 = `${prefix}_adm1`;
    const both1 = `${prefix}_both1`;

    const cOp1 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: op1, password: 'pass123456', roles: ['operator'] });
    expect(cOp1.status).toBe(201);

    const cAdm1 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: adm1, password: 'pass123456', roles: ['admin'] });
    expect(cAdm1.status).toBe(201);

    const cBoth1 = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: both1, password: 'pass123456', roles: ['admin', 'operator'] });
    expect(cBoth1.status).toBe(201);

    // role=admin should include adm1 and both1
    const admins = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, role: 'admin' });
    expect(admins.status).toBe(200);
    const adminNames = admins.body.map((u: any) => u.username);
    expect(adminNames).toEqual(expect.arrayContaining([adm1, both1]));
    expect(adminNames).not.toContain(op1);
    expect(Number(admins.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    // role=operator should include op1 and both1
    const operators = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, role: 'operator' });
    expect(operators.status).toBe(200);
    const opNames = operators.body.map((u: any) => u.username);
    expect(opNames).toEqual(expect.arrayContaining([op1, both1]));
    expect(opNames).not.toContain(adm1);
    expect(Number(operators.headers['x-total-count'])).toBeGreaterThanOrEqual(2);

    // sort by username asc
    const sortedAsc = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, sort: 'username', order: 'asc' });
    expect(sortedAsc.status).toBe(200);
    const ascNames = sortedAsc.body.map((u: any) => u.username);
    const ascSorted = [...ascNames].sort();
    expect(ascNames).toEqual(ascSorted);

    // sort by username desc
    const sortedDesc = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: prefix, sort: 'username', order: 'desc' });
    expect(sortedDesc.status).toBe(200);
    const descNames = sortedDesc.body.map((u: any) => u.username);
    const descSorted = [...descNames].sort().reverse();
    expect(descNames).toEqual(descSorted);
  });
});