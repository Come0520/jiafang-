import request from 'supertest';
import express from 'express';

describe('health version branches', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.APP_VERSION;
  });

  test('uses APP_VERSION env when present', async () => {
    process.env.APP_VERSION = '1.2.3-env';
    const router = (await import('../src/routes/health')).default;
    const app = express();
    app.use('/health', router);
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe('1.2.3-env');
  });

  test('falls back to unknown when package.json cannot be read', async () => {
    // Force path.join to return a non-existent file to trigger require error
    jest.doMock('path', () => ({
      join: (..._parts: string[]) => '/does/not/exist/package.json',
    }));
    const router = (await import('../src/routes/health')).default;
    const app = express();
    app.use('/health', router);
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe('unknown');
  });
});