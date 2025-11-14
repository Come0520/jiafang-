import request from 'supertest';
import { app } from '../src/app';

async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('admin users list & detail', () => {
  it('requires admin for list and detail', async () => {
    const resList = await request(app).get('/api/users');
    expect(resList.status).toBe(401);
    const resDetail = await request(app).get('/api/users/admin');
    expect(resDetail.status).toBe(401);
  });

  it('admin can list users and see details', async () => {
    const token = await login('admin', 'admin123');

    // create a new operator user to ensure list has > 2
    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: `u_${Date.now()}`, password: 'p123456', roles: ['operator'] });
    expect(created.status).toBe(201);

    const list = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.length).toBeGreaterThanOrEqual(2);
    const usernames = list.body.map((u: any) => u.username);
    expect(usernames).toContain('admin');
    expect(usernames).toContain('operator');

    const detail = await request(app).get('/api/users/admin').set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.username).toBe('admin');
    expect(detail.body.roles).toContain('admin');
  });
});