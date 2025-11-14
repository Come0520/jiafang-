import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin update roles user not found', () => {
  it('returns 404 USER_NOT_FOUND when target user does not exist', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .patch('/api/users/__not_exist__/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['admin'] });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });
});