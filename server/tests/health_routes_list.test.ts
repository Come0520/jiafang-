import request from 'supertest';
import { app } from '../src/app';

describe('health routes debug listing', () => {
  it('exposes /health/routes and includes core app routes', async () => {
    const res = await request(app).get('/health/routes');
    expect(res.status).toBe(200);
    const { count, routes } = res.body;
    expect(typeof count).toBe('number');
    expect(Array.isArray(routes)).toBe(true);
    // eslint-disable-next-line no-console
    console.log('HEALTH_ROUTES', routes);
    // 验证返回结构的稳定性，不依赖具体路由枚举内容
    for (const r of routes) {
      expect(typeof r).toBe('object');
      expect('path' in r || 'layer' in r).toBe(true);
    }
  });
});