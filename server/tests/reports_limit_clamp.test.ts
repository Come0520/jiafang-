import express from 'express';
import request from 'supertest';

// Mock prisma db minimal to satisfy handlers
let mockDb: any = {};
jest.mock('../src/db/prisma', () => ({ db: mockDb }));

describe('reports routes limit clamp', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    mockDb = {
      order: { findMany: jest.fn() },
      productSku: { findMany: jest.fn() },
    };
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/reports')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('GET /reports/top-products uses default 10 when limit=0 (falsy)', async () => {
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 10, qty: 1 }] },
    ]);
    mockDb.productSku.findMany.mockResolvedValueOnce([
      { sku: 'S1', product: { name: 'N1' } },
    ]);
    const res = await request(app)
      .get('/api/reports/top-products?limit=0')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(10);
  });

  test('GET /reports/top-products clamps limit above 100 to 100', async () => {
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 10, qty: 1 }] },
    ]);
    mockDb.productSku.findMany.mockResolvedValueOnce([
      { sku: 'S1', product: { name: 'N1' } },
    ]);
    const res = await request(app)
      .get('/api/reports/top-products?limit=999')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(100);
  });

  test('GET /reports/top-customers uses default 10 when limit=0 and clamps above 100 to 100', async () => {
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', userId: 'U1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 10, qty: 1 }] },
    ]);
    const low = await request(app)
      .get('/api/reports/top-customers?limit=0')
      .set('x-admin', 'true');
    expect(low.status).toBe(200);
    expect(low.body.limit).toBe(10);

    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O2', userId: 'U1', state: 'COMPLETED', items: [{ sku: 'S2', unitPrice: 10, qty: 2 }] },
    ]);
    const high = await request(app)
      .get('/api/reports/top-customers?limit=1000')
      .set('x-admin', 'true');
    expect(high.status).toBe(200);
    expect(high.body.limit).toBe(100);
  });
});