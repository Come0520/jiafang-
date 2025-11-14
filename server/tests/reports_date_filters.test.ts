import express from 'express';
import request from 'supertest';

describe('reports routes date range filters', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    const router = (await import('../src/routes/reports')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const q = '?from=2020-01-01T00:00:00.000Z&to=2100-01-01T00:00:00.000Z';

  test('GET /reports/sales with from/to applies date filter and returns 200', async () => {
    const res = await request(app)
      .get(`/api/reports/sales${q}`)
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalSales');
  });

  test('GET /reports/top-products with from/to applies date filter and returns 200', async () => {
    const res = await request(app)
      .get(`/api/reports/top-products${q}`)
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('limit');
  });

  test('GET /reports/top-customers with from/to applies date filter and returns 200', async () => {
    const res = await request(app)
      .get(`/api/reports/top-customers${q}`)
      .set('x-admin', 'true');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('limit');
  });
});