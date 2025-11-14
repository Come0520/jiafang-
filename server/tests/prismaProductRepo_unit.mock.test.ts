import { jest } from '@jest/globals';

describe('prismaProductRepo with mocked prisma db', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  function installMockDb() {
    const products = new Map<string, any>();
    const skusByProduct = new Map<string, Array<{ sku: string; spec?: string; price: number; stock: number }>>();
    let seq = 1;
    const api: any = {
      product: {
        create: jest.fn(async ({ data }: any) => {
          const id = data.id ?? `P-${seq++}`;
          const row = {
            id,
            name: data.name,
            images: data.images ?? [],
            category: data.category ?? null,
            description: data.description ?? null,
            createdAt: data.createdAt ?? new Date(),
            updatedAt: new Date(),
          };
          products.set(id, row);
          return row;
        }),
        findUnique: jest.fn(async ({ where: { id }, include }: any) => {
          const row = products.get(id) || null;
          if (!row) return null;
          const skus = skusByProduct.get(id) || [];
          return include?.skus ? { ...row, skus } : row;
        }),
        findMany: jest.fn(async ({ include, orderBy }: any) => {
          let arr = Array.from(products.values());
          if (orderBy?.createdAt === 'desc') {
            arr = arr.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
          }
          return include?.skus ? arr.map((r) => ({ ...r, skus: skusByProduct.get(r.id) || [] })) : arr;
        }),
        update: jest.fn(async ({ where: { id }, data, include }: any) => {
          const row = products.get(id);
          const updated = {
            ...row,
            name: data.name ?? row.name,
            images: data.images ?? row.images,
            category: Object.prototype.hasOwnProperty.call(data, 'category') ? data.category : row.category,
            description: Object.prototype.hasOwnProperty.call(data, 'description') ? data.description : row.description,
            updatedAt: new Date(),
          };
          products.set(id, updated);
          const skus = skusByProduct.get(id) || [];
          return include?.skus ? { ...updated, skus } : updated;
        }),
        delete: jest.fn(async ({ where: { id } }: any) => {
          if (!products.has(id)) throw new Error('PRODUCT_NOT_FOUND');
          products.delete(id);
        }),
      },
      productSku: {
        create: jest.fn(async ({ data }: any) => {
          const list = skusByProduct.get(data.productId) || [];
          list.push({ sku: data.sku, spec: data.spec ?? undefined, price: Number(data.price || 0), stock: Number(data.stock || 0) });
          skusByProduct.set(data.productId, list);
        }),
      },
    };
    jest.doMock('../src/db/prisma', () => ({ db: api }));
    // Avoid requiring a real prisma client
    jest.doMock('@prisma/client', () => ({}), { virtual: true });
    return { api, products, skusByProduct };
  }

  test('insert creates product and skus and returns full product', async () => {
    const { api, skusByProduct } = installMockDb();
    const { prismaProductRepo } = await import('../src/repo/prismaProductRepo');
    const created = await prismaProductRepo.insert({
      name: 'Bath Towel',
      images: ['a.jpg'],
      skus: [
        { sku: 'S-1', price: 99, stock: 10 },
        { sku: 'S-2', price: 199, stock: 0 },
      ],
      category: 'HOME',
      description: 'soft',
    } as any);
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('Bath Towel');
    expect(Array.isArray(created.skus)).toBe(true);
    expect(created.skus.length).toBe(2);
    expect(api.product.create).toHaveBeenCalled();
    expect(api.productSku.create).toHaveBeenCalledTimes(2);
    const pid = created.id;
    expect((skusByProduct.get(pid) || []).length).toBe(2);
  });

  test('get returns null when missing and product when present', async () => {
    const { api } = installMockDb();
    const { prismaProductRepo } = await import('../src/repo/prismaProductRepo');
    const missing = await prismaProductRepo.get('P-404');
    expect(missing).toBeNull();
    await api.product.create({ data: { id: 'P-1', name: 'A', images: [], createdAt: new Date(), updatedAt: new Date() } });
    await api.productSku.create({ data: { productId: 'P-1', sku: 'S-1', price: 1, stock: 2 } });
    const got = await prismaProductRepo.get('P-1');
    expect(got && got.id).toBe('P-1');
    expect(got && got.skus.length).toBe(1);
  });

  test('update applies partial fields and returns updated product', async () => {
    const { api } = installMockDb();
    const { prismaProductRepo } = await import('../src/repo/prismaProductRepo');
    await api.product.create({ data: { id: 'P-2', name: 'Old', images: ['x.png'], category: null, description: null } });
    const updated = await prismaProductRepo.update('P-2', { name: 'New', images: ['y.png'] });
    expect(updated.id).toBe('P-2');
    expect(updated.name).toBe('New');
    expect(updated.images).toEqual(['y.png']);
    expect(api.product.update).toHaveBeenCalled();
  });

  test('delete returns false on error and true on success', async () => {
    const { api } = installMockDb();
    const { prismaProductRepo } = await import('../src/repo/prismaProductRepo');
    const resFalse = await prismaProductRepo.delete('P-404');
    expect(resFalse).toBe(false);
    await api.product.create({ data: { id: 'P-3', name: 'A', images: [] } });
    const resTrue = await prismaProductRepo.delete('P-3');
    expect(resTrue).toBe(true);
  });

  test('list returns products with skus sorted by createdAt desc', async () => {
    const { api } = installMockDb();
    const { prismaProductRepo } = await import('../src/repo/prismaProductRepo');
    const t1 = new Date(Date.now() - 1000);
    const t2 = new Date();
    await api.product.create({ data: { id: 'P-10', name: 'A', images: [], createdAt: t1 } });
    await api.product.create({ data: { id: 'P-11', name: 'B', images: [], createdAt: t2 } });
    await api.productSku.create({ data: { productId: 'P-10', sku: 'S-1', price: 1, stock: 1 } });
    const list = await prismaProductRepo.list();
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list[0].id).toBe('P-11');
    expect(list[1].id).toBe('P-10');
  });
});