import request from 'supertest';
import { app } from '../src/app';

async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin create user', () => {
  it('requires admin', async () => {
    const res = await request(app).post('/api/users').send({ username: 'u1', password: 'p123456' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('admin can create operator and admin users', async () => {
    const token = await login('admin', 'admin123');

    const resOp = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: `op_${Date.now()}`, password: 'p123456', roles: ['operator'] });
    expect(resOp.status).toBe(201);
    expect(resOp.body.roles).toContain('operator');

    const resAdmin = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: `adm_${Date.now()}`, password: 'p123456', roles: ['admin'] });
    expect(resAdmin.status).toBe(201);
    expect(resAdmin.body.roles).toContain('admin');
  });
});