import request from 'supertest';
import { app } from '../src/app';
import { auditRepo } from '../src/repo/auditRepo';

describe('audit logs for order review operations', () => {
  async function login(username: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ username, password });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  }

  it('records audit_approve with targetType=order and traceId', async () => {
    const adminToken = await login('admin', 'admin123');

    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-AUD-AP', qty: 1 }], address: 'Hangzhou' });
    expect(createRes.status).toBe(201);
    const oid = createRes.body.id as string;

    const voucherRes = await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(voucherRes.status).toBe(200);

    const auditRes = await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });
    expect(auditRes.status).toBe(200);

    const logs = await auditRepo.list({ targetType: 'order', targetId: oid });
    const approveLog = logs.find((l) => l.action === 'audit_approve' && l.targetId === oid);
    expect(approveLog).toBeTruthy();
    expect(typeof approveLog!.userId).toBe('string');
    expect(approveLog!.targetType).toBe('order');
    expect(approveLog!.action).toBe('audit_approve');
    // payload.traceId 应存在且为字符串
    const traceId = approveLog!.payload?.traceId;
    expect(typeof traceId).toBe('string');
  });

  it('records audit_reject with reason and traceId', async () => {
    const adminToken = await login('admin', 'admin123');

    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-AUD-RJ', qty: 1 }], address: 'Suzhou' });
    expect(createRes.status).toBe(201);
    const oid = createRes.body.id as string;

    const voucherRes = await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(voucherRes.status).toBe(200);

    const reason = 'invalid proof';
    const auditRes = await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'reject', reason });
    expect(auditRes.status).toBe(200);

    const logs = await auditRepo.list({ targetType: 'order', targetId: oid });
    const rejectLog = logs.find((l) => l.action === 'audit_reject' && l.targetId === oid);
    expect(rejectLog).toBeTruthy();
    expect(rejectLog!.targetType).toBe('order');
    expect(rejectLog!.action).toBe('audit_reject');
    expect(rejectLog!.payload?.reason).toBe(reason);
    const traceId = rejectLog!.payload?.traceId;
    expect(typeof traceId).toBe('string');
  });
});