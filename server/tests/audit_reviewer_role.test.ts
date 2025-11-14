import request from 'supertest';
import { app } from '../src/app';
import { auditRepo } from '../src/repo/auditRepo';

async function login(username: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('RBAC for audit route: reviewer allowed, operator denied', () => {
  it('allows reviewer to approve and records audit_approve', async () => {
    // login admin to create reviewer user
    const adminToken = await login('admin', 'admin123');
    const uname = `rev_${Date.now()}`;
    const createReviewer = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: uname, password: 'rev123456', roles: ['reviewer'] });
    expect(createReviewer.status).toBe(201);

    // login as reviewer
    const reviewerToken = await login(uname, 'rev123456');

    // create order and voucher to reach IN_REVIEW
    const createOrder = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-RBAC-REV', qty: 1 }], address: 'Nanjing' });
    expect(createOrder.status).toBe(201);
    const oid = createOrder.body.id as string;

    const voucherRes = await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(voucherRes.status).toBe(200);

    // reviewer approves
    const auditRes = await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ action: 'approve' });
    expect(auditRes.status).toBe(200);

    const logs = await auditRepo.list({ targetType: 'order', targetId: oid });
    const approveLog = logs.find((l) => l.action === 'audit_approve' && l.targetId === oid);
    expect(approveLog).toBeTruthy();
    expect(approveLog!.targetType).toBe('order');
    expect(typeof approveLog!.userId).toBe('string');
    expect(typeof approveLog!.payload?.traceId).toBe('string');
  });

  it('denies operator from auditing (role mismatch)', async () => {
    const opToken = await login('operator', 'op123456');
    const createOrder = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-RBAC-OP', qty: 1 }], address: 'Shanghai' });
    expect(createOrder.status).toBe(201);
    const oid = createOrder.body.id as string;

    const voucherRes = await request(app)
      .post('/api/vouchers')
      .send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] });
    expect(voucherRes.status).toBe(200);

    const auditRes = await request(app)
      .post(`/api/audit/${oid}`)
      .set('Authorization', `Bearer ${opToken}`)
      .send({ action: 'approve' });
    expect(auditRes.status).toBe(401);
    expect(auditRes.body.code).toBe('UNAUTHORIZED');
  });
});