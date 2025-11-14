import request from 'supertest';
import { app } from '../src/app';

async function loginAdmin(): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin users list query validation', () => {
  it('rejects invalid role value', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .get('/api/users?role=invalid')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('rejects invalid order value', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .get('/api/users?order=invalid')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('rejects invalid date in from/to', async () => {
    const token = await loginAdmin();
    const res = await request(app)
      .get('/api/users?from=not-an-iso-date')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});