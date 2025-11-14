import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin create user duplicate', () => {
  it('returns 409 USER_EXISTS when creating duplicate username', async () => {
    const token = await loginAdmin();
    const uname = `dup_${Date.now()}`;

    const first = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: uname, password: 'pass123456', roles: ['operator'] });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: uname, password: 'pass123456', roles: ['operator'] });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('USER_EXISTS');
  });
});