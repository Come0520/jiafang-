import request from 'supertest';
import { app } from '../src/app';

describe('orders create payload validation', () => {
  it('rejects missing body', async () => {
    const res = await request(app).post('/api/orders').send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_INVALID_PAYLOAD');
  });

  it('rejects empty items array', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [], address: 'addr' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_INVALID_PAYLOAD');
  });

  it('rejects non-string address', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-V', qty: 1 }], address: 123 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ORDER_INVALID_PAYLOAD');
  });
});