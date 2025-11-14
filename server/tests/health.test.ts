import request from 'supertest';
import { app } from '../src/app';
import path from 'path';

describe('health endpoint', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.version).toBe('string');
    // 版本优先来自 APP_VERSION，其次来自 package.json
    const pkg = require(path.join(__dirname, '..', 'package.json')) as { version?: string };
    if (process.env.APP_VERSION) {
      expect(res.body.version).toBe(process.env.APP_VERSION);
    } else if (typeof pkg.version === 'string') {
      expect(res.body.version).toBe(pkg.version);
    }
    // traceId 应该存在并为字符串
    expect(typeof res.body.traceId).toBe('string');
  });
});