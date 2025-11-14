import request from 'supertest';
import { app } from '../src/app';

describe('orders extra negative/edge paths', () => {
  it('returns empty list when page exceeds total', async () => {
    // Create a couple of orders
    const o1 = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'A', qty: 1 }], address: 'addr-1' });
    expect(o1.status).toBe(201);

    const o2 = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'B', qty: 2 }], address: 'addr-2' });
    expect(o2.status).toBe(201);

    const res = await request(app).get('/api/orders?page=9999&limit=10');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
    expect(res.headers['x-total-count']).toBeDefined();
  });

  it('allows cancel in REJECTED state', async () => {
    // Create order
    const create = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'C', qty: 1 }], address: 'addr-3' });
    expect(create.status).toBe(201);
    const id = create.body.id as string;

    // Upload vouchers to move to IN_REVIEW
    const voucher = await request(app)
      .post('/api/vouchers')
      .send({ orderId: id, files: [{ mimeType: 'image/png', sizeMB: 1 }] });
    expect(voucher.status).toBe(200);
    expect(voucher.body.state).toBe('IN_REVIEW');

    // Reject via audit as admin
    const reject = await request(app)
      .post(`/api/audit/${id}`)
      .set('x-admin', 'true')
      .send({ action: 'reject', reason: 'invalid proof' });
    expect(reject.status).toBe(200);
    expect(reject.body.state).toBe('REJECTED');

    // Cancel should be allowed in REJECTED
    const cancel = await request(app).post(`/api/orders/${id}/cancel`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.state).toBe('CANCELLED');
  });
});