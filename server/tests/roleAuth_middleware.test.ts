import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { requireRole, requireAnyRole } from '../src/middleware/roleAuth';

const SECRET = process.env.JWT_SECRET || 'test-secret';

function sign(payload: any) {
  return jwt.sign(payload, SECRET, { algorithm: 'HS256' });
}

describe('roleAuth middleware', () => {
  function buildApp() {
    const app = express();
    app.get('/admin-only', requireRole('admin'), (_req, res) => res.json({ ok: true }));
    app.get('/any-admin-or-customer', requireAnyRole(['admin', 'customer']), (_req, res) => res.json({ ok: true }));
    app.get('/any-member-or-customer', requireAnyRole(['member', 'customer']), (_req, res) => res.json({ ok: true }));
    return app;
  }

  test('rejects when no auth header is present', async () => {
    const app = buildApp();
    const r1 = await request(app).get('/admin-only');
    expect(r1.status).toBe(401);
    const r2 = await request(app).get('/any-admin-or-customer');
    expect(r2.status).toBe(401);
  });

  test('rejects invalid bearer token', async () => {
    const app = buildApp();
    const r = await request(app).get('/admin-only').set('authorization', 'Bearer invalid.token.here');
    expect(r.status).toBe(401);
  });

  test('allows admin role via bearer token', async () => {
    const app = buildApp();
    const token = sign({ sub: 'U-1', username: 'admin', roles: ['admin'] });
    const r = await request(app).get('/admin-only').set('authorization', `Bearer ${token}`);
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  test('allows customer via any-role, but not admin-only', async () => {
    const app = buildApp();
    const token = sign({ sub: 'U-2', username: 'cust', roles: ['customer'] });
    const r1 = await request(app).get('/any-admin-or-customer').set('authorization', `Bearer ${token}`);
    expect(r1.status).toBe(200);
    const r2 = await request(app).get('/admin-only').set('authorization', `Bearer ${token}`);
    expect(r2.status).toBe(401);
  });

  test('x-admin:true header bypasses requireAnyRole when admin is required', async () => {
    const app = buildApp();
    const r = await request(app).get('/any-admin-or-customer').set('x-admin', 'true');
    expect(r.status).toBe(200);
  });

  test('x-admin does not bypass requireRole (must use bearer token)', async () => {
    const app = buildApp();
    const r = await request(app).get('/admin-only').set('x-admin', 'true');
    expect(r.status).toBe(401);
  });

  test('any member or customer via bearer token passes', async () => {
    const app = buildApp();
    const token = sign({ sub: 'U-3', username: 'mem', roles: ['member'] });
    const r = await request(app).get('/any-member-or-customer').set('authorization', `Bearer ${token}`);
    expect(r.status).toBe(200);
  });
});