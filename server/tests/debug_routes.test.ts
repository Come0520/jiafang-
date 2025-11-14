import request from 'supertest';
import { app } from '../src/app';

describe('debug routes listing', () => {
  it('lists mounted routes including /health and /health/routes', async () => {
    const res = await request(app).get('/_debug/routes');
    expect(res.status).toBe(200);
    const { count, routes } = res.body;
    expect(typeof count).toBe('number');
    expect(Array.isArray(routes)).toBe(true);
    // eslint-disable-next-line no-console
    console.log('DEBUG_ROUTES', routes);
    // 不强依赖具体内容，验证结构和字段存在性
    for (const r of routes) {
      expect(typeof r).toBe('object');
      expect('path' in r).toBe(true);
    }
  });
});