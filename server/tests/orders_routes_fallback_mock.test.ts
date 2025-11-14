import express from 'express';
import request from 'supertest';

// Mock orderRepo to throw in list()
jest.mock('../src/repo/orderRepo', () => {
  return {
    orderRepo: {
      list: jest.fn(async () => { throw new Error('repo-down'); }),
      get: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    },
  };
});

describe('orders routes fallback when repo.list throws', () => {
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

  test('GET /orders returns [] with headers when format=array (default)', async () => {
    const res = await request(app)
      .get('/api/orders')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
    // Headers
    expect(res.headers['x-total-count']).toBe('0');
    // x-fallback header may be present (best-effort)
    if (res.headers['x-fallback']) {
      expect(res.headers['x-fallback']).toBe('orders:list');
    }
  });

  test('GET /orders returns object with empty items when format=object', async () => {
    const res = await request(app)
      .get('/api/orders?format=object&page=2&limit=5')
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], total: 0, page: 2, limit: 5 });
    expect(res.headers['x-total-count']).toBe('0');
  });
});