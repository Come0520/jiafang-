import request from 'supertest';
import { app } from '../src/app';
import { auditRepo } from '../src/repo/auditRepo';

describe('SF electronic waybill generation and shipping flow', () => {
  it('generates waybill as admin and ships using generated trackingNo', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-WB-1', qty: 1 }], address: 'Shanghai' });
    expect(createRes.status).toBe(201);
    const oid = createRes.body.id as string;

    // upload voucher -> IN_REVIEW
    const voucherRes = await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(voucherRes.status).toBe(200);

    // approve -> PAID_CONFIRMED
    const auditRes = await request(app)
      .post(`/api/audit/${oid}`)
      .set('x-admin', 'true')
      .send({ action: 'approve' });
    expect(auditRes.status).toBe(200);

    // generate waybill
    const waybillRes = await request(app)
      .post(`/api/waybill/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', labelFormat: 'PDF' });
    expect(waybillRes.status).toBe(200);
    expect(waybillRes.body.shipping).toBeTruthy();
    const trackingNo = waybillRes.body.shipping.trackingNo as string;
    const labelUrl = waybillRes.body.shipping.labelUrl as string;
    expect(typeof trackingNo).toBe('string');
    expect(trackingNo.length).toBeGreaterThan(6);
    expect(typeof labelUrl).toBe('string');

    // audit log should include waybill_create
    const logs = await auditRepo.list({ targetType: 'order', targetId: oid });
    const wbLog = logs.find((l) => l.action === 'waybill_create');
    expect(wbLog).toBeTruthy();

    // ship without trackingNo in payload -> should use generated one
    const shipRes = await request(app)
      .post(`/api/ship/${oid}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF' });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.state).toBe('SHIPPED');
    expect(shipRes.body.shipping.trackingNo).toBe(trackingNo);
  });

  it('rejects waybill generation without admin', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-WB-2', qty: 1 }], address: 'Suzhou' });
    expect(createRes.status).toBe(201);
    const oid = createRes.body.id as string;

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
      .post(`/api/waybill/${oid}`)
      .send({ carrier: 'SF' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });
});