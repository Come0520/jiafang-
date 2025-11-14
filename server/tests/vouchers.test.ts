import request from 'supertest';
import { app } from '../src/app';

describe('voucher constraints and state checks', () => {
  let orderId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-X', qty: 1 }], address: 'Nanjing' });
    orderId = res.body.id;
  });

  it('rejects invalid mime type', async () => {
    const res = await request(app)
      .post('/api/vouchers')
      .send({ orderId, files: [{ mimeType: 'image/gif', sizeMB: 1 }] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VOUCHER_FILE_TYPE_INVALID');
  });

  it('rejects oversize file', async () => {
    const res = await request(app)
      .post('/api/vouchers')
      .send({ orderId, files: [{ mimeType: 'image/jpeg', sizeMB: 6 }] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VOUCHER_FILE_SIZE_EXCEEDED');
  });

  it('rejects too many files', async () => {
    const files = [
      { mimeType: 'image/jpeg', sizeMB: 1 },
      { mimeType: 'image/jpeg', sizeMB: 1 },
      { mimeType: 'image/jpeg', sizeMB: 1 },
      { mimeType: 'image/jpeg', sizeMB: 1 },
    ];
    const res = await request(app).post('/api/vouchers').send({ orderId, files });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VOUCHER_FILE_COUNT_EXCEEDED');
  });

  it('moves to IN_REVIEW on valid voucher', async () => {
    const res = await request(app)
      .post('/api/vouchers')
      .send({ orderId, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('IN_REVIEW');
  });

  it('rejects voucher upload in PAID_CONFIRMED state', async () => {
    await request(app)
      .post(`/api/audit/${orderId}`)
      .set('x-admin', 'true')
      .send({ action: 'approve' })
      .expect(200);
    const res = await request(app)
      .post('/api/vouchers')
      .send({ orderId, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_STATE_NOT_ALLOWED');
  });
});