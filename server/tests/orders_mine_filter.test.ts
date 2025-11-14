import request from 'supertest';
import jwt from 'jsonwebtoken';

let app: any;
const secret = 'dev-secret-change-me';

beforeAll(() => {
  process.env.NODE_CONFIG = JSON.stringify({
    persistence: { driver: 'memory' },
    jwt: { secret, expiresIn: '1h' },
  });
  // 延迟加载 app 以使用覆盖的配置
  app = require('../src/app').app;
});

describe('orders list mine=true filter', () => {
  it('requires token for mine=true', async () => {
    const res = await request(app).get('/api/orders').query({ mine: 'true' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('rejects invalid token for mine=true', async () => {
    const res = await request(app)
      .get('/api/orders')
      .query({ mine: 'true' })
      .set('Authorization', 'Bearer invalid');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('filters to only current user orders when token is valid', async () => {
    const adminToken = jwt.sign({ sub: 'user-admin', username: 'admin', roles: ['admin'] }, secret, { expiresIn: '1h' });
    const operatorToken = jwt.sign({ sub: 'user-operator', username: 'operator', roles: ['operator'] }, secret, { expiresIn: '1h' });

    // 创建不同来源的订单：管理员、游客、操作员
    const a1 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ sku: 'A1', qty: 1 }], address: 'From-Admin-1' });
    expect(a1.status).toBe(201);

    const a2 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ sku: 'A2', qty: 1 }], address: 'From-Admin-2' });
    expect(a2.status).toBe(201);

    const v1 = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'V1', qty: 1 }], address: 'From-Visitor-1' });
    expect(v1.status).toBe(201);

    const o1 = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ items: [{ sku: 'O1', qty: 1 }], address: 'From-Operator-1' });
    expect(o1.status).toBe(201);

    // mine=true 仅返回当前用户（admin）的订单
    const mineAdmin = await request(app)
      .get('/api/orders')
      .query({ format: 'object', mine: 'true' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(mineAdmin.status).toBe(200);
    expect(mineAdmin.body).toHaveProperty('items');
    const addrs = (mineAdmin.body.items || []).map((x: any) => x.address);
    expect(addrs.length).toBeGreaterThanOrEqual(1);
    expect(addrs.every((addr: any) => String(addr).startsWith('From-Admin'))).toBe(true);
    expect(addrs.some((addr: any) => String(addr).includes('Visitor') || String(addr).includes('Operator'))).toBe(false);
  });
});