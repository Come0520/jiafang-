import request from 'supertest';
import { app } from '../src/app';

describe('audit route negative paths and validation', () => {
  it('returns 404 when order not found', async () => {
    const res = await request(app)
      .post('/api/audit/00000000-0000-0000-0000-000000000000')
      .set('x-admin', 'true')
      .send({ action: 'approve' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ORDER_NOT_FOUND');
  });

  it('returns 400 when state not IN_REVIEW', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-AUD-NEG', qty: 1 }], address: 'Nanjing' });
    const oid = createRes.body.id as string;
    // direct audit without vouchers
    const res = await request(app)
      .post(`/api/audit/${oid}`)
      .set('x-admin', 'true')
      .send({ action: 'approve' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_STATE_NOT_ALLOWED');
  });

  it('returns 400 on invalid audit action', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-AUD-INV', qty: 1 }], address: 'Suzhou' });
    const oid = createRes.body.id as string;
    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);
    const res = await request(app)
      .post(`/api/audit/${oid}`)
      .set('x-admin', 'true')
      .send({ action: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ACTION');
  });

  it('returns 400 on invalid logs list query (page/min limit)', async () => {
    const res = await request(app)
      .get('/api/audit/logs')
      .set('x-admin', 'true')
      .query({ page: 0, limit: 0 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});