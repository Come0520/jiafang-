import express from 'express';
import request from 'supertest';

// Force config failure so adminOpsLimiter falls back to default rateLimit
jest.mock('config', () => ({
  has: jest.fn(() => false),
  get: jest.fn(() => { throw new Error('no-config'); }),
}));

describe('upload routes adminOpsLimiter fallback', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/upload')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('POST /admin/upload still works (400 no file) under limiter fallback', async () => {
    const res = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_NO_FILE');
  });
});