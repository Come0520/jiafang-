import request from 'supertest';
import { app } from '../src/app';

describe('voucher presign upload URL', () => {
  let adminToken: string;
  let orderId: string;

  beforeAll(async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.accessToken as string;

    // create pending voucher order via existing flow
    const createOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ sku: 'sku-1', qty: 1 }], address: 'addr' });
    expect(createOrder.status).toBe(201);
    orderId = createOrder.body.id as string;

    // set order to PENDING_VOUCHER if needed (some flows set default state)
    // presign endpoint checks state; rely on initial state allowing voucher according to implementation
  });

  test('rejects unauthenticated', async () => {
    const res = await request(app)
      .post('/api/vouchers/presign')
      .send({ orderId, filename: 'a.jpg', contentType: 'image/jpeg', sizeMB: 1 });
    expect(res.status).toBe(401);
  });

  test('rejects invalid contentType', async () => {
    const res = await request(app)
      .post('/api/vouchers/presign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId, filename: 'a.gif', contentType: 'image/gif', sizeMB: 1 });
    expect(res.status).toBe(400);
  });

  test('rejects oversize file', async () => {
    const res = await request(app)
      .post('/api/vouchers/presign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId, filename: 'a.pdf', contentType: 'application/pdf', sizeMB: 10 });
    expect(res.status).toBe(400);
  });

  test('returns presigned url for valid payload', async () => {
    const res = await request(app)
      .post('/api/vouchers/presign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId, filename: 'a.png', contentType: 'image/png', sizeMB: 1 });
    expect(res.status).toBe(200);
    expect(typeof res.body.uploadUrl).toBe('string');
    expect(typeof res.body.objectKey).toBe('string');
    expect(res.body.headers['Content-Type']).toBe('image/png');
    expect(res.body.objectKey).toContain(`vouchers/${orderId}/`);
  });
});