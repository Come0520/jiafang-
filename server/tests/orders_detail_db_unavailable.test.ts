import express from 'express';
import request from 'supertest';

// Mock orderRepo.get to throw to hit 503 branch
jest.mock('../src/repo/orderRepo', () => ({
  orderRepo: {
    get: jest.fn(async () => { throw new Error('db-down'); }),
    list: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
  },
}));

describe('orders detail DB unavailable branch', () => {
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

  test('GET /orders/:id returns 503 when repo throws', async () => {
    const res = await request(app).get('/api/orders/any-id').set('x-admin', 'true');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('DB_UNAVAILABLE');
  });
});