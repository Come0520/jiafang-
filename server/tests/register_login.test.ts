import request from 'supertest';
import { app } from '../src/app';

describe('register and login flow', () => {
  it('registers operator and returns token, then /auth/me works', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: `user_${Date.now()}`, password: 'pass123456' });
    expect(reg.status).toBe(201);
    const token = reg.body.accessToken;
    expect(typeof token).toBe('string');

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(Array.isArray(me.body.roles)).toBe(true);
    expect(me.body.roles).toContain('operator');
  });

  it('rejects duplicate username', async () => {
    const uname = `dup_${Date.now()}`;
    const a = await request(app).post('/api/auth/register').send({ username: uname, password: 'p123456' });
    expect(a.status).toBe(201);
    const b = await request(app).post('/api/auth/register').send({ username: uname, password: 'p123456' });
    expect(b.status).toBe(409);
    expect(b.body.code).toBe('USER_EXISTS');
  });
});