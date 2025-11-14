import request from 'supertest';
import { app } from '../src/app';

describe('auth route negative paths', () => {
  it('returns 401 for invalid username', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'no_such_user_123', password: 'abcdef' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 for wrong password', async () => {
    // First register a valid user
    const username = `wrongpw_user_${Date.now()}`;
    const register = await request(app)
      .post('/api/auth/register')
      .send({ username, password: 'topsecret' });
    expect([200, 201]).toContain(register.status);

    // Attempt login with incorrect password (valid length)
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username, password: 'wrongpw123' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 409 when registering an existing username', async () => {
    const username = `dup_user_${Date.now()}`;
    const first = await request(app)
      .post('/api/auth/register')
      .send({ username, password: 'supersecret' });
    expect([200, 201]).toContain(first.status);

    const second = await request(app)
      .post('/api/auth/register')
      .send({ username, password: 'anothersecret' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('USER_EXISTS');
  });

  it('returns 401 for /auth/me without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 for /auth/me with invalid token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });
});