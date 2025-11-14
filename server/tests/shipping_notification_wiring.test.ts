import request from 'supertest';
import { app } from '../src/app';

// Mock the shipping notification enqueue to observe calls
jest.mock('../src/jobs/shippingNotification', () => {
  return {
    enqueueShippingNotification: jest.fn().mockResolvedValue(undefined),
  };
});

import { enqueueShippingNotification } from '../src/jobs/shippingNotification';

describe('shipping route wiring to notification job', () => {
  it('enqueues notification after successful ship', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-N1', qty: 1 }], address: 'Hangzhou' });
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
      .send({ carrier: 'SF', trackingNo: 'SF-999' });
    expect(res.status).toBe(200);
    expect(enqueueShippingNotification).toHaveBeenCalledTimes(1);
    const arg = (enqueueShippingNotification as jest.Mock).mock.calls[0][0];
    expect(arg.id).toBe(oid);
    expect(arg.shipping).toEqual({ carrier: 'SF', trackingNo: 'SF-999' });
  });
});