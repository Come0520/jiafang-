import express from 'express';
import request from 'supertest';
import { OrderState } from '../src/enums/status';

describe('waybill routes (mock orderRepo)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/waybill')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('POST /waybill/:id 400 when payload invalid', async () => {
    const res = await request(app)
      .post('/api/waybill/00000000-0000-0000-0000-000000000000')
      .set('x-admin', 'true')
      .send({ carrier: 'INVALID', labelFormat: 'PDF' });
    expect(res.status).toBe(400);
  });

  test('POST /waybill/:id 404 when order not found', async () => {
    const res = await request(app)
      .post('/api/waybill/00000000-0000-0000-0000-000000000000')
      .set('x-admin', 'true')
      .send({ carrier: 'SF', labelFormat: 'PDF' });
    expect(res.status).toBe(404);
  });

  test('POST /waybill/:id 400 when state not allowed', async () => {
    const { orderRepo } = await import('../src/repo/orderRepo');
    const all = await orderRepo.list();
    // pick a non-PAID_CONFIRMED order
    const notAllowed = all.find((o) => o.state !== OrderState.PAID_CONFIRMED);
    expect(notAllowed).toBeTruthy();
    const res = await request(app)
      .post(`/api/waybill/${notAllowed!.id}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', labelFormat: 'PDF' });
    expect(res.status).toBe(400);
  });

  test('POST /waybill/:id succeeds for PAID_CONFIRMED order', async () => {
    const { orderRepo } = await import('../src/repo/orderRepo');
    const all = await orderRepo.list();
    const ok = all.find((o) => o.state === OrderState.PAID_CONFIRMED);
    expect(ok).toBeTruthy();
    const res = await request(app)
      .post(`/api/waybill/${ok!.id}`)
      .set('x-admin', 'true')
      .send({ carrier: 'SF', labelFormat: 'PDF' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('id', ok!.id);
    expect(res.body).toHaveProperty('shipping');
    expect(res.body.shipping).toHaveProperty('trackingNo');
    expect(res.body.shipping).toHaveProperty('labelUrl');
  });
});