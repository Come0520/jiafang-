import express from 'express';
import request from 'supertest';
import path from 'path';

// Prepare a mutable mock object for prisma db, and mock module by its import specifier
let mockDb: any = {};
jest.mock('../src/db/prisma', () => ({ db: mockDb }));

describe('reports routes (mocked prisma db)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    // rebuild mock db object before importing router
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

  test('GET /reports/sales aggregates sales and profit', async () => {
    // two completed orders with items
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 100, qty: 2 }] },
      { id: 'O2', state: 'COMPLETED', items: [{ sku: 'S2', unitPrice: 50, qty: 1 }] },
    ]);
    mockDb.productSku.findMany.mockResolvedValueOnce([
      { sku: 'S1', price: 80, compareAtPrice: 80 },
      { sku: 'S2', price: 50, compareAtPrice: 50 },
    ]);
    const res = await request(app)
      .get('/api/reports/sales')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalSales');
    expect(res.body).toHaveProperty('totalProfit');
    expect(res.body.totalSales).toBeGreaterThan(0);
  });

  test('GET /reports/top-products returns ranked items', async () => {
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 100, qty: 2 }, { sku: 'S2', unitPrice: 10, qty: 1 }] },
      { id: 'O2', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 100, qty: 1 }] },
    ]);
    mockDb.productSku.findMany.mockResolvedValueOnce([
      { sku: 'S1', product: { name: 'Prod-1' } },
      { sku: 'S2', product: { name: 'Prod-2' } },
    ]);
    const res = await request(app)
      .get('/api/reports/top-products?limit=5')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThan(0);
    const first = res.body.items[0];
    expect(first).toHaveProperty('sku');
    expect(first).toHaveProperty('totalQuantity');
  });

  test('GET /reports/top-customers returns ranked customers by amount', async () => {
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', userId: 'U1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 30, qty: 3 }] },
      { id: 'O2', userId: 'U2', state: 'COMPLETED', items: [{ sku: 'S2', unitPrice: 100, qty: 1 }] },
      { id: 'O3', userId: 'U1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 30, qty: 1 }] },
    ]);
    const res = await request(app)
      .get('/api/reports/top-customers?limit=10')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThan(0);
    const names = (res.body.items || []).map((x: any) => x.userId);
    expect(names).toEqual(expect.arrayContaining(['U1', 'U2']));
  });
});