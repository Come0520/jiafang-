import request from 'supertest';
import { app } from '../src/app';

describe('admin update user roles - invalid types', () => {
  let adminToken: string;

  beforeAll(async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.accessToken as string;
  });

  test('rejects when roles is missing', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('rejects when roles is not an array (string)', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: 'admin' as any });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('rejects when roles is not an array (number)', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: 123 as any });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('rejects when roles contains non-string item', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['admin', 1 as any] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('rejects when roles array is empty', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: [] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  test('rejects when roles contains unknown role value', async () => {
    const res = await request(app)
      .patch('/api/users/operator/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['operator', 'superadmin'] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});