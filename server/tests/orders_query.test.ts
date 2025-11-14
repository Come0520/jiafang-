import request from 'supertest';
import { app } from '../src/app';

describe('orders query APIs', () => {
  it('lists orders', async () => {
    // create two orders
    await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-Q1', qty: 1 }], address: 'Shanghai' })
      .expect(201);
    await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-Q2', qty: 2 }], address: 'Nanjing' })
      .expect(201);

    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
    expect(res.body[0]).toHaveProperty('id');
    expect(res.body[0]).toHaveProperty('state');
  });

  it('gets order detail by id and 404 on missing', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-Q3', qty: 1 }], address: 'Wuxi' })
      .expect(201);
    const oid = createRes.body.id;

    const detail = await request(app).get(`/api/orders/${oid}`);
    expect(detail.status).toBe(200);
    expect(detail.body.id).toBe(oid);
    expect(detail.body).toHaveProperty('items');

    const missing = await request(app).get('/api/orders/00000000-0000-0000-0000-000000000000');
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('ORDER_NOT_FOUND');
  });
});