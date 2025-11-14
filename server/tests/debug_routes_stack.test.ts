import express from 'express';
import request from 'supertest';
import debugRouter from '../src/routes/debug';

describe('debug routes listing', () => {
  test('lists app routes including GET and mounted routers', async () => {
    const app = express();
    // simple route
    app.get('/health/ping', (_req, res) => res.json({ pong: true }));
    // mounted router
    const api = express.Router();
    api.get('/hello', (_req, res) => res.json({ hi: true }));
    app.use('/api', api);
    // mount debug
    app.use('/debug', debugRouter);

    const resp = await request(app).get('/debug/routes');
    expect(resp.status).toBe(200);
    const { count, routes } = resp.body;
    expect(count).toBeGreaterThanOrEqual(2);
    const hasGet = routes.some((r: any) => r.method === 'GET');
    const hasUse = routes.some((r: any) => r.method === 'USE');
    expect(hasGet).toBe(true);
    expect(hasUse).toBe(true);
  });
});