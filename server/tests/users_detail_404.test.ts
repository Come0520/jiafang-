import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin users detail 404', () => {
  it('returns 404 when user not found', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .get('/api/users/__not_exist__')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });
});