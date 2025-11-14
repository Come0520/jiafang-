import express from 'express';
import request from 'supertest';
import path from 'path';
import jwt from 'jsonwebtoken';
import { userRepo } from '../src/repo/userRepo';

function adminToken(): string {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  return jwt.sign({ sub: 'u-admin', username: 'admin', roles: ['admin'] }, secret, { expiresIn: '1h' });
}

describe('users routes with mocked repo', () => {
  const app = express();
  app.use(express.json());
  const usersRouter = require(path.join(__dirname, '../src/routes/users')).default;
  app.use('/api', usersRouter);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('list users returns object format with total header', async () => {
    jest.spyOn(userRepo, 'list').mockResolvedValueOnce([
      { id: 'U-1', username: 'alice', passwordHash: 'x', roles: ['operator'], createdAt: new Date(), updatedAt: new Date() },
      { id: 'U-2', username: 'bob', passwordHash: 'x', roles: ['admin'], createdAt: new Date(), updatedAt: new Date() },
    ] as any);
    jest.spyOn(userRepo, 'count').mockResolvedValueOnce(2);
    const token = adminToken();
    const res = await request(app)
      .get('/api/users?format=object&limit=10&order=asc')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.headers['x-total-count']).toBe('2');
    expect(res.body.items.length).toBe(2);
    expect(res.body.items[0]).toHaveProperty('username');
  });

  test('list users rejects invalid query', async () => {
    const token = adminToken();
    const res = await request(app)
      .get('/api/users?limit=0')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('get user detail 404 when not found', async () => {
    jest.spyOn(userRepo, 'findByUsername').mockResolvedValueOnce(null);
    const token = adminToken();
    const res = await request(app)
      .get('/api/users/ghost')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  test('update roles 404 when user not found', async () => {
    jest.spyOn(userRepo, 'updateRoles').mockRejectedValueOnce(new Error('USER_NOT_FOUND'));
    const token = adminToken();
    const res = await request(app)
      .patch('/api/users/alice/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['reviewer'] });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  test('create user success', async () => {
    jest.spyOn(userRepo, 'createUser').mockResolvedValueOnce({
      id: 'U-3', username: 'charlie', passwordHash: 'x', roles: ['operator'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    const token = adminToken();
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: 'charlie', password: 'xxx123', roles: ['operator'] });
    expect(res.status).toBe(201);
    expect(res.body.username).toBe('charlie');
  });
});