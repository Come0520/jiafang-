import request from 'supertest';
import { app } from '../src/app';

describe('JWT admin auth for audit and ship', () => {
  async function login(username: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ username, password });
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
    return res.body.accessToken as string;
  }

  it('allows admin via JWT to audit and ship', async () => {
    const token = await login('admin', 'admin123');

    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-JWT-A', qty: 1 }], address: 'Nanjing' });
    const oid = createRes.body.id;

    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);

    await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' })
      .expect(200);

    await request(app)
      .post(`/api/ship/${oid}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ carrier: 'SF', trackingNo: 'SF-JWT-001' })
      .expect(200);
  });

  it('rejects non-admin via JWT for admin-only routes', async () => {
    const token = await login('operator', 'op123456');

    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-JWT-B', qty: 1 }], address: 'Chengdu' });
    const oid = createRes.body.id;

    await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] })
      .expect(200);

    const resAudit = await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    expect(resAudit.status).toBe(401);
    expect(resAudit.body.code).toBe('UNAUTHORIZED');

    const resShip = await request(app)
      .post(`/api/ship/${oid}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ carrier: 'SF', trackingNo: 'SF-JWT-002' });
    expect(resShip.status).toBe(401);
    expect(resShip.body.code).toBe('UNAUTHORIZED');
  });
});