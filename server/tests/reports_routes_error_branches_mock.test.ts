import express from 'express';
import request from 'supertest';

// Prepare a mutable mock object for prisma db, and mock module by its import specifier
let mockDb: any = {};
jest.mock('../src/db/prisma', () => ({ db: mockDb }));

describe('reports routes error branches (mocked prisma db)', () => {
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

  test('GET /reports/sales returns 500 when db.order.findMany throws (covers parseDate invalid input)', async () => {
    mockDb.order.findMany.mockRejectedValueOnce(new Error('db-down'));
    const res = await request(app)
      .get('/api/reports/sales?from=not-a-date&to=also-bad')
      .set('x-admin', 'true');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });

  test('GET /reports/top-products returns 500 when productSku lookup throws', async () => {
    // Ensure we go past orders aggregation to productSku lookup
    mockDb.order.findMany.mockResolvedValueOnce([
      { id: 'O1', state: 'COMPLETED', items: [{ sku: 'S1', unitPrice: 100, qty: 2 }] },
    ]);
    mockDb.productSku.findMany.mockRejectedValueOnce(new Error('lookup-failed'));
    const res = await request(app)
      .get('/api/reports/top-products?limit=5')
      .set('x-admin', 'true');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });

  test('GET /reports/top-customers returns 500 when db.order.findMany throws', async () => {
    mockDb.order.findMany.mockRejectedValueOnce(new Error('db-down'));
    const res = await request(app)
      .get('/api/reports/top-customers?limit=10')
      .set('x-admin', 'true');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });
});