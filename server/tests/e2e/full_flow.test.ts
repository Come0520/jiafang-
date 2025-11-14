import request from 'supertest';
import { app } from '../../src/app';

// End-to-end smoke covering: register/login -> create order -> upload voucher -> approve -> ship
// This test uses Prisma with Supabase Postgres in CI and relies on seeded admin/operator accounts.

describe('E2E: full user-to-admin order flow', () => {
  const uniq = Date.now();
  const username = `e2e_user_${uniq}`;
  const password = 'pass123456';
  let operatorToken = '';
  let adminToken = '';
  let orderId = '';

  it('registers a new operator and obtains token', async () => {
    const reg = await request(app).post('/api/auth/register').send({ username, password });
    expect(reg.status).toBe(201);
    expect(reg.body.accessToken).toBeTruthy();
    operatorToken = reg.body.accessToken;
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${operatorToken}`);
    expect(me.status).toBe(200);
    expect(Array.isArray(me.body.roles)).toBe(true);
    expect(me.body.roles).toContain('operator');
  });

  it('admin login', async () => {
    const adminLogin = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.accessToken).toBeTruthy();
    adminToken = adminLogin.body.accessToken;
  });

  it('creates an order', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ items: [{ sku: 'SKU-001', qty: 2 }], address: 'Beijing Chaoyang' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.state).toBe('PENDING_VOUCHER');
    orderId = res.body.id;
  });

  it('uploads voucher files and moves to IN_REVIEW', async () => {
    const res = await request(app)
      .post('/api/vouchers')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        orderId,
        files: [
          { mimeType: 'image/png', sizeMB: 1 },
          { mimeType: 'application/pdf', sizeMB: 0.5 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(orderId);
    expect(res.body.state).toBe('IN_REVIEW');
  });

  it('admin approves audit to PAID_CONFIRMED', async () => {
    const res = await request(app)
      .post(`/api/audit/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('PAID_CONFIRMED');
  });

  it('admin ships order and reaches SHIPPED', async () => {
    const res = await request(app)
      .post(`/api/ship/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ carrier: 'SF', trackingNo: `SF${uniq}` });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('SHIPPED');
    expect(res.body.shipping).toMatchObject({ carrier: 'SF', trackingNo: `SF${uniq}` });
  });

  it('verifies final state via detail endpoint', async () => {
    const res = await request(app).get(`/api/orders/${orderId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(orderId);
    expect(res.body.state).toBe('SHIPPED');
  });
});