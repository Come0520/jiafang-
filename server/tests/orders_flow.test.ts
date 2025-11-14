import request from 'supertest';
import { app } from '../src/app';

describe('orders create and cancel', () => {
  let orderId: string;

  it('creates order with locked inventory and PENDING_VOUCHER', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-1', qty: 2 }], address: 'Shanghai' });
    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe('string');
    expect(res.body.state).toBe('PENDING_VOUCHER');
    orderId = res.body.id;
  });

  it('rejects cancel in invalid state after audit approve', async () => {
    // submit voucher
    await request(app)
      .post('/api/vouchers')
      .send({ orderId, files: [{ mimeType: 'image/jpeg', sizeMB: 4 }] })
      .expect(200);

    // approve
    await request(app)
      .post(`/api/audit/${orderId}`)
      .set('x-admin', 'true')
      .send({ action: 'approve' })
      .expect(200);

    const res = await request(app).post(`/api/orders/${orderId}/cancel`).send();
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_STATE_NOT_ALLOWED');
  });

  it('allows cancel when state is REJECTED', async () => {
    // create new order and reject
    const resCreate = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-2', qty: 1 }], address: 'Beijing' });
    const oid = resCreate.body.id;
    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 3 }] })
      .expect(200);
    await request(app)
      .post(`/api/audit/${oid}`)
      .set('x-admin', 'true')
      .send({ action: 'reject', reason: 'no match' })
      .expect(200);

    const resCancel = await request(app).post(`/api/orders/${oid}/cancel`).send();
    expect(resCancel.status).toBe(200);
    expect(resCancel.body.state).toBe('CANCELLED');
  });
});