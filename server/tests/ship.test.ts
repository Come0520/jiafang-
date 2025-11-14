import request from 'supertest';
import { app } from '../src/app';

describe('shipping entry', () => {
  it('rejects shipping in IN_REVIEW state', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-S1', qty: 1 }], address: 'Hangzhou' });
    const oid = createRes.body.id;
    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);
    const res = await request(app)
      .post(`/api/ship/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', trackingNo: 'SF123' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_STATE_NOT_ALLOWED');
  });

  it('moves to SHIPPED after approve and correct payload', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-S2', qty: 1 }], address: 'Suzhou' });
    const oid = createRes.body.id;
    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);
    await request(app)
      .post(`/api/audit/${oid}`)
      .set('x-admin', 'true')
      .send({ action: 'approve' })
      .expect(200);

    const res = await request(app)
      .post(`/api/ship/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', trackingNo: 'SF456' });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('SHIPPED');
    expect(res.body.shipping).toEqual({ carrier: 'SF', trackingNo: 'SF456' });
  });
});