import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app';

function issueAdminToken(): string {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  return jwt.sign({ sub: 'u-admin', username: 'admin', roles: ['admin'] }, secret, { expiresIn: '1h' });
}

describe('admin products CRUD', () => {
  it('rejects unauthenticated create', async () => {
    const res = await request(app)
      .post('/api/admin/products')
      .send({ name: 'T-未授权', skus: [{ sku: 'SKU-X', price: 100, stock: 1 }] });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('creates product and can list/get', async () => {
    const token = issueAdminToken();
    const payload = {
      name: `T-${Date.now()}`,
      images: [],
      category: 'test',
      description: 'unit',
      skus: [{ sku: 'SKU-T', spec: '默认', price: 12345, stock: 9 }],
    };
    const created = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(created.status).toBe(201);
    expect(created.body).toHaveProperty('id');
    const id = created.body.id as string;

    const list = await request(app).get('/api/products');
    expect(list.status).toBe(200);
    const ids = (list.body as any[]).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining([id]));

    const detail = await request(app).get(`/api/products/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.name).toBe(payload.name);
    expect(Array.isArray(detail.body.skus)).toBe(true);

    const updated = await request(app)
      .put(`/api/admin/products/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: payload.name + '-updated' });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe(payload.name + '-updated');

    const del = await request(app)
      .delete(`/api/admin/products/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 204]).toContain(del.status);
  });
});