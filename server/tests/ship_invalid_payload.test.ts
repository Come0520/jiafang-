import request from 'supertest';
import { app } from '../src/app';

describe('ship route invalid payload', () => {
  it('rejects invalid shipping payload when fields missing or wrong types', async () => {
    // prepare order in PAID_CONFIRMED
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SHIP-PAY-1', qty: 1 }], address: 'Addr' });
    const oid = createRes.body.id as string;
    await request(app).post('/api/vouchers').send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] }).expect(200);
    await request(app).post(`/api/audit/${oid}`).set('x-admin', 'true').send({ action: 'approve' }).expect(200);

    // missing carrier/trackingNo
    const missing = await request(app).post(`/api/ship/${oid}`).set('x-admin', 'true').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('ORDER_INVALID_PAYLOAD');

    // wrong types
    const wrongTypes = await request(app)
      .post(`/api/ship/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 123, trackingNo: true });
    expect(wrongTypes.status).toBe(400);
    expect(wrongTypes.body.code).toBe('ORDER_INVALID_PAYLOAD');
  });
});