import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin create user validation', () => {
  it('rejects invalid payload: short username', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: 'a', password: 'p123456', roles: ['operator'] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('rejects invalid roles', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: `bad_${Date.now()}`, password: 'p123456', roles: ['invalid'] });
    expect(res.status).toBe(400);
  });
});
