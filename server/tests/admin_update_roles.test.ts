import request from 'supertest';
import { app } from '../src/app';

describe('admin update user roles', () => {
  test('rejects unauthorized', async () => {
    const res = await request(app)
      .patch('/api/users/someone/roles')
      .send({ roles: ['admin'] });
    expect(res.status).toBe(401);
  });

  test('admin can update operator to admin', async () => {
    // login as admin
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    // create operator user via admin
    const uname = `jane_${Date.now()}`;
    const createUser = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: uname, password: 'jane1234', roles: ['operator'] });
    expect(createUser.status).toBe(201);

    // update roles to admin
    const updateRoles = await request(app)
      .patch(`/api/users/${uname}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['admin'] });
    expect(updateRoles.status).toBe(200);
    expect(updateRoles.body.roles).toEqual(['admin']);

    // login as jane and verify roles via /auth/me
    const loginJane = await request(app)
      .post('/api/auth/login')
      .send({ username: uname, password: 'jane1234' });
    expect(loginJane.status).toBe(200);
    const janeToken = loginJane.body.accessToken as string;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${janeToken}`);
    expect(me.status).toBe(200);
    expect(me.body.username).toBe(uname);
    expect(me.body.roles).toEqual(['admin']);
  });

  test('rejects invalid roles payload', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    const adminToken = loginAdmin.body.accessToken as string;

    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['invalid'] });
    expect(res.status).toBe(400);
  });
});