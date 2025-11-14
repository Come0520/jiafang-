import request from 'supertest';
import { app } from '../src/app';

describe('admin auth for audit and ship', () => {
  it('rejects audit without admin header', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-A', qty: 1 }], address: 'Hangzhou' });
    const oid = createRes.body.id;
    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);

    const res = await request(app).post(`/api/audit/${oid}`).send({ action: 'approve' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('allows audit with admin header, and ship requires admin', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-B', qty: 1 }], address: 'Suzhou' });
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

    const resNoAdmin = await request(app).post(`/api/ship/${oid}`).send({ carrier: 'SF', trackingNo: 'SF001' });
    expect(resNoAdmin.status).toBe(401);
    expect(resNoAdmin.body.code).toBe('UNAUTHORIZED');

    const resAdmin = await request(app)
      .post(`/api/ship/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', trackingNo: 'SF001' });
    expect(resAdmin.status).toBe(200);
    expect(resAdmin.body.state).toBe('SHIPPED');
  });
});