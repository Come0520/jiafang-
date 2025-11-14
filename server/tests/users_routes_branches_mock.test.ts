import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import path from 'path';

// Create a mutable mock repo and ensure users.ts imports this mocked module
const mockUserRepo: any = {
  findByUsername: jest.fn(),
  updatePassword: jest.fn(),
  updateRoles: jest.fn(),
  disable: jest.fn(),
  enable: jest.fn(),
  delete: jest.fn(),
  list: jest.fn(),
  count: jest.fn(),
};

jest.mock('../src/repo/userRepo', () => ({ userRepo: mockUserRepo }));

function makeToken(username: string, roles: string[] = ['customer']): string {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  return jwt.sign({ sub: `u-${username}`, username, roles }, secret, { expiresIn: '1h' });
}

function makeAdminToken(username = 'admin'): string {
  return makeToken(username, ['admin']);
}

describe('users routes additional branches (mocked behaviors)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const usersRouter = (await import('../src/routes/users')).default;
    app.use('/api', usersRouter);
    // reset mock implementations
    Object.keys(mockUserRepo).forEach((k) => {
      (mockUserRepo as any)[k] = jest.fn();
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // /users/me/password
  test('change password self returns 401 when x-admin bypass (no req.user)', async () => {
    const res = await request(app)
      .post('/api/users/me/password')
      .set('x-admin', 'true')
      .send({ oldPassword: 'abcdef', newPassword: 'abcdefg' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  test('change password self 404 when user not found', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce(null);
    const token = makeToken('ghost', ['customer']);
    const res = await request(app)
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ oldPassword: 'abc12345', newPassword: 'new12345' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  test('change password self 400 when old password mismatch', async () => {
    const hash = bcrypt.hashSync('cust12345', 10);
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'u-customer-1', username: 'customer1', passwordHash: hash, roles: ['customer'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    const token = makeToken('customer1', ['customer']);
    const res = await request(app)
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ oldPassword: 'wrong-pass', newPassword: 'new12345' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_OLD_PASSWORD');
  });

  test('change password self success path', async () => {
    const hash = bcrypt.hashSync('cust12345', 10);
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'u-customer-1', username: 'customer1', passwordHash: hash, roles: ['customer'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    mockUserRepo.updatePassword.mockResolvedValueOnce({
      id: 'u-customer-1', username: 'customer1', passwordHash: bcrypt.hashSync('new12345', 10), roles: ['customer'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    const token = makeToken('customer1', ['customer']);
    const res = await request(app)
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ oldPassword: 'cust12345', newPassword: 'new12345' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('password changed successfully');
  });

  // /users/:username/password (admin)
  test('reset password 400 for invalid payload', async () => {
    const token = makeAdminToken('admin');
    const res = await request(app)
      .post('/api/users/alice/password')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('reset password 404 when user not found', async () => {
    mockUserRepo.updatePassword.mockRejectedValueOnce(new Error('USER_NOT_FOUND'));
    const token = makeAdminToken('admin');
    const res = await request(app)
      .post('/api/users/ghost/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ newPassword: 'new12345' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  test('reset password success returns user data', async () => {
    mockUserRepo.updatePassword.mockResolvedValueOnce({
      id: 'U-2', username: 'bob', passwordHash: bcrypt.hashSync('new12345', 10), roles: ['operator'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    const token = makeAdminToken('admin');
    const res = await request(app)
      .post('/api/users/bob/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ newPassword: 'new12345' });
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('bob');
    expect(res.body).toHaveProperty('id');
  });

  // /users/:username/status (admin)
  test('update status 400 when disabling self', async () => {
    const token = makeAdminToken('admin');
    const res = await request(app)
      .patch('/api/users/admin/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ disabled: true });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DISABLE_SELF_FORBIDDEN');
  });

  test('update status 400 when disabling the last admin', async () => {
    // bypass auth via x-admin
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'u-admin', username: 'admin', passwordHash: 'x', roles: ['admin'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    mockUserRepo.count.mockResolvedValueOnce(1);
    const res = await request(app)
      .patch('/api/users/admin/status')
      .set('x-admin', 'true')
      .send({ disabled: true });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('LAST_ADMIN_FORBIDDEN');
  });

  test('update status success disable operator user', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'U-1', username: 'alice', passwordHash: 'x', roles: ['operator'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    mockUserRepo.disable.mockResolvedValueOnce({
      id: 'U-1', username: 'alice', passwordHash: 'x', roles: ['operator'], disabledAt: new Date(), createdAt: new Date(), updatedAt: new Date(),
    } as any);
    const res = await request(app)
      .patch('/api/users/alice/status')
      .set('x-admin', 'true')
      .send({ disabled: true });
    expect(res.status).toBe(200);
    expect(res.body.disabled).toBe(true);
  });

  test('update status 404 when target user not found', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce(null);
    const res = await request(app)
      .patch('/api/users/missing/status')
      .set('x-admin', 'true')
      .send({ disabled: true });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  // DELETE /users/:username (admin)
  test('delete user 400 when deleting self', async () => {
    const token = makeAdminToken('admin');
    const res = await request(app)
      .delete('/api/users/admin')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DELETE_SELF_FORBIDDEN');
  });

  test('delete user 404 when target not found', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce(null);
    const res = await request(app)
      .delete('/api/users/ghost')
      .set('x-admin', 'true');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  test('delete user 400 when trying to delete last admin', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'u-admin', username: 'admin', passwordHash: 'x', roles: ['admin'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    mockUserRepo.count.mockResolvedValueOnce(1);
    const res = await request(app)
      .delete('/api/users/admin')
      .set('x-admin', 'true');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('LAST_ADMIN_FORBIDDEN');
  });

  test('delete user success returns 204', async () => {
    mockUserRepo.findByUsername.mockResolvedValueOnce({
      id: 'U-operator', username: 'operator', passwordHash: 'x', roles: ['operator'], createdAt: new Date(), updatedAt: new Date(),
    } as any);
    mockUserRepo.delete.mockResolvedValueOnce(true);
    const res = await request(app)
      .delete('/api/users/operator')
      .set('x-admin', 'true');
    expect(res.status).toBe(204);
  });

  // GET /users fallback branch
  test('list users fallback when repo throws (array format)', async () => {
    mockUserRepo.list.mockRejectedValueOnce(new Error('DB_DOWN'));
    const res = await request(app)
      .get('/api/users')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.headers['x-total-count']).toBe('0');
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('list users fallback when repo throws (object format)', async () => {
    mockUserRepo.list.mockRejectedValueOnce(new Error('DB_DOWN'));
    const res = await request(app)
      .get('/api/users?format=object')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.headers['x-total-count']).toBe('0');
    expect(res.body).toHaveProperty('items');
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.total).toBe(0);
  });
});