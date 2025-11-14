import express from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';

describe('productsAdmin routes (mocked repos)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());

    const router = (await import('../src/routes/productsAdmin')).default;
    app.use(router);
  });

  test('POST /admin/products 400 on validation error', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    const insertSpy = jest.spyOn(productRepo as any, 'insert').mockResolvedValue({} as any);
    const res = await request(app)
      .post('/admin/products')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(400);
    expect(insertSpy).not.toHaveBeenCalled();
  });

  test('POST /admin/products 201 on success and audits', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    const { auditRepo } = await import('../src/repo/auditRepo');
    const created = { id: 'P-1', name: 'Towel', skus: [{ sku: 'S-1', price: 199 }] } as any;
    jest.spyOn(productRepo as any, 'insert').mockResolvedValue(created);
    const auditSpy = jest.spyOn(auditRepo as any, 'record').mockResolvedValue(undefined as any);
    const res = await request(app)
      .post('/admin/products')
      .set('x-admin', 'true')
      .send({ name: 'Towel', images: [], skus: [{ sku: 'S-1', price: 199, stock: 10 }] });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe('P-1');
    expect(auditSpy).toHaveBeenCalled();
  });

  test('PUT /admin/products/:id 400 on invalid payload', async () => {
    const res = await request(app)
      .put('/admin/products/P-1')
      .set('x-admin', 'true')
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  test('PUT /admin/products/:id 404 on not found', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'update').mockRejectedValue(new Error('PRODUCT_NOT_FOUND'));
    const res = await request(app)
      .put('/admin/products/P-404')
      .set('x-admin', 'true')
      .send({ name: 'Updated' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PRODUCT_NOT_FOUND');
  });

  test('PUT /admin/products/:id 500 on server error', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'update').mockRejectedValue(new Error('boom'));
    const res = await request(app)
      .put('/admin/products/P-1')
      .set('x-admin', 'true')
      .send({ name: 'Updated' });
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });

  test('DELETE /admin/products/:id 404 when not exists', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'get').mockResolvedValue(null);
    const res = await request(app)
      .delete('/admin/products/P-404')
      .set('x-admin', 'true');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PRODUCT_NOT_FOUND');
  });

  test('DELETE /admin/products/:id 204 on success and audits', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    const { auditRepo } = await import('../src/repo/auditRepo');
    jest.spyOn(productRepo as any, 'get').mockResolvedValue({ id: 'P-1', name: 'Towel' } as any);
    jest.spyOn(productRepo as any, 'delete').mockResolvedValue(true);
    const auditSpy = jest.spyOn(auditRepo as any, 'record').mockResolvedValue(undefined as any);
    const res = await request(app)
      .delete('/admin/products/P-1')
      .set('x-admin', 'true');
    expect(res.status).toBe(204);
    expect(auditSpy).toHaveBeenCalled();
  });

  test('DELETE /admin/products/:id 500 when repo reports failure', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'get').mockResolvedValue({ id: 'P-1', name: 'Towel' } as any);
    jest.spyOn(productRepo as any, 'delete').mockResolvedValue(false);
    const res = await request(app)
      .delete('/admin/products/P-1')
      .set('x-admin', 'true');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });
});