import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

function tokenWithRoles(roles: string[]) {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  return jwt.sign({ sub: 'u-1', username: 'tester', roles }, secret, { expiresIn: '1h' });
}

describe('public products routes (mocked repo)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/products')).default;
    // mock productRepo
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'list').mockResolvedValue([
      {
        id: 'P-1', name: 'A', mainImage: '/uploads/a.jpg',
        skus: [
          { sku: 'S-1', price: 100, compareAtPrice: 120 },
          { sku: 'S-2', price: 90 }
        ]
      },
      {
        id: 'P-2', name: 'B', images: ['/uploads/b.jpg'],
        skus: [ { sku: 'S-3', price: 300, compareAtPrice: 280 } ]
      }
    ] as any);
    jest.spyOn(productRepo as any, 'get').mockImplementation(async (...args: any[]) => {
      const id = String(args[0]);
      if (id === 'P-1') return { id: 'P-1', name: 'A', skus: [{ sku: 'S-1', price: 100, compareAtPrice: 120 }, { sku: 'S-2', price: 90 }] } as any;
      if (id === 'P-2') return { id: 'P-2', name: 'B', skus: [{ sku: 'S-3', price: 300, compareAtPrice: 280 }] } as any;
      return null;
    });
    app.use('/api', router);
  });

  test('GET /products returns list for guest with minPrice = min(sku.price)', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const p1 = res.body.find((p: any) => p.id === 'P-1');
    expect(p1.minPrice).toBe(90);
    expect(p1.image).toBe('/uploads/a.jpg');
    expect(p1.priceApproved).toBe(false);
  });

  test('GET /products uses compareAtPrice for professor_customer', async () => {
    const token = tokenWithRoles(['professor_customer']);
    const res = await request(app).get('/api/products').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const p1 = res.body.find((p: any) => p.id === 'P-1');
    expect(p1.minPrice).toBe(120);
  });

  test('GET /products marks priceApproved for admin/operator', async () => {
    const token = tokenWithRoles(['admin']);
    const res = await request(app).get('/api/products').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const p1 = res.body.find((p: any) => p.id === 'P-1');
    expect(p1.priceApproved).toBe(true);
  });

  test('GET /products/:id returns detail and maps price by role', async () => {
    const prof = tokenWithRoles(['professor_customer']);
    const guestDetail = await request(app).get('/api/products/P-1');
    expect(guestDetail.status).toBe(200);
    expect(Array.isArray(guestDetail.body.skus)).toBe(true);
    const guestPrice = guestDetail.body.skus[0].price;
    const profDetail = await request(app).get('/api/products/P-1').set('Authorization', `Bearer ${prof}`);
    expect(profDetail.status).toBe(200);
    const profPrice = profDetail.body.skus[0].price;
    expect(profPrice).not.toBe(guestPrice);
    expect(profDetail.body.priceApproved).toBe(false);
  });
});