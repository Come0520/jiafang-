import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

describe('orders create route auth and role branches', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/orders')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('POST /orders 401 when no token and no admin bypass in non-test env', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-NOAUTH', qty: 1 }], address: 'ADDR' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    process.env.NODE_ENV = prevEnv;
  });

  test('POST /orders 401 when invalid bearer token and no admin bypass in non-test env', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer invalid.token.here')
      .send({ items: [{ sku: 'SKU-BADJWT', qty: 1 }], address: 'ADDR' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    process.env.NODE_ENV = prevEnv;
  });

  test('POST /orders 403 when customer lacks price_access', async () => {
    const SECRET = process.env.JWT_SECRET || 'test-secret';
    const token = jwt.sign({ sub: 'U-CUST', username: 'cust', roles: ['customer'] }, SECRET, { algorithm: 'HS256' });
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ sku: 'SKU-CUT', qty: 1 }], address: 'ADDR' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  test('POST /orders 201 when customer has price_access', async () => {
    const SECRET = process.env.JWT_SECRET || 'test-secret';
    const token = jwt.sign({ sub: 'U-CUST2', username: 'cust2', roles: ['customer', 'price_access'] }, SECRET, { algorithm: 'HS256' });
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ sku: 'SKU-GOOD', qty: 1 }], address: 'ADDR' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.state).toBe('PENDING_VOUCHER');
  });
});