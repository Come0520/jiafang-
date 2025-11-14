import { jest } from '@jest/globals';

describe('prismaOrderRepo with mocked prisma db', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  function installMockDb() {
    const orders = new Map<string, any>();
    const orderItems = new Map<string, Array<{ sku: string; qty: number; unitPrice: number }>>();
    const productSkus = new Map<string, number>();
    productSkus.set('SKU-A', 100);
    const api: any = {
      order: {
        create: jest.fn(async ({ data }: any) => {
          const row = {
            id: data.id,
            userId: data.userId ?? null,
            address: data.address,
            state: data.state,
            lockedUntil: data.lockedUntil ?? null,
            voucherFiles: data.voucherFiles ?? null,
            auditReason: data.auditReason ?? null,
            shipping: data.shipping ?? null,
            createdAt: data.createdAt ?? new Date(),
            updatedAt: new Date(),
          };
          orders.set(row.id, row);
          return row;
        }),
        update: jest.fn(async ({ where: { id }, data }: any) => {
          const row = orders.get(id);
          const updated = {
            ...row,
            userId: data.userId ?? row.userId,
            address: data.address ?? row.address,
            state: data.state ?? row.state,
            lockedUntil: Object.prototype.hasOwnProperty.call(data, 'lockedUntil') ? data.lockedUntil : row.lockedUntil,
            voucherFiles: data.voucherFiles ?? row.voucherFiles,
            auditReason: data.auditReason ?? row.auditReason,
            shipping: data.shipping ?? row.shipping,
            updatedAt: new Date(),
          };
          orders.set(id, updated);
          return updated;
        }),
        deleteMany: jest.fn(async () => {
          orders.clear();
          orderItems.clear();
        }),
      },
      productSku: {
        findUnique: jest.fn(async ({ where: { sku } }: any) => {
          if (sku === 'ERR') throw new Error('lookup failed');
          const price = productSkus.get(sku);
          return price != null ? { sku, price } : null;
        }),
      },
      orderItem: {
        create: jest.fn(async ({ data }: any) => {
          const list = orderItems.get(data.orderId) || [];
          list.push({ sku: data.sku, qty: data.qty, unitPrice: data.unitPrice });
          orderItems.set(data.orderId, list);
        }),
      },
      finders: {
        order: {
          findUnique: jest.fn(async ({ where: { id }, include }: any) => {
            const row = orders.get(id);
            if (!row) return null;
            const items = orderItems.get(id) || [];
            return include?.items ? { ...row, items } : row;
          }),
          findMany: jest.fn(async ({ include, orderBy }: any) => {
            let arr = Array.from(orders.values());
            if (orderBy?.createdAt === 'desc') {
              arr = arr.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
            }
            return include?.items ? arr.map((r) => ({ ...r, items: orderItems.get(r.id) || [] })) : arr;
          }),
        },
      },
    };
    // Mock prisma db singleton
    jest.doMock('../src/db/prisma', () => ({ db: api }));
    return { api, orders, orderItems, productSkus };
  }

  test('insert creates items with unitPrice from productSku or 0 and returns order', async () => {
    const { api, orderItems } = installMockDb();
    const { prismaOrderRepo } = await import('../src/repo/prismaOrderRepo');
    const order = {
      id: 'O-1',
      userId: 'U-1',
      items: [
        { sku: 'SKU-A', qty: 1 },
        { sku: 'SKU-X', qty: 2 },
        { sku: 'ERR', qty: 3 },
      ],
      address: 'addr',
      state: 'PENDING_VOUCHER' as any,
      lockedUntil: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any;
    const res = await prismaOrderRepo.insert(order);
    expect(res.id).toBe('O-1');
    const items = orderItems.get('O-1') || [];
    expect(items.length).toBe(3);
    const upA = items.find((i) => i.sku === 'SKU-A')!;
    const upX = items.find((i) => i.sku === 'SKU-X')!;
    const upE = items.find((i) => i.sku === 'ERR')!;
    expect(upA.unitPrice).toBe(100);
    expect(upX.unitPrice).toBe(0);
    expect(upE.unitPrice).toBe(0);
    expect(api.orderItem.create).toHaveBeenCalledTimes(3);
  });

  test('update applies lockedUntil null branch and returns updated order', async () => {
    const { api } = installMockDb();
    const { prismaOrderRepo } = await import('../src/repo/prismaOrderRepo');
    // seed one order
    await api.order.create({ data: { id: 'O-2', address: 'addr', state: 'PENDING_VOUCHER', createdAt: new Date() } });
    const updated = await prismaOrderRepo.update({ id: 'O-2', address: 'addr2', state: 'SHIPPED', lockedUntil: null } as any);
    expect(updated.id).toBe('O-2');
    expect(api.order.update).toHaveBeenCalled();
    const callArg = (api.order.update as any).mock.calls[0][0].data;
    expect(Object.prototype.hasOwnProperty.call(callArg, 'lockedUntil')).toBe(true);
    expect(callArg.lockedUntil).toBeNull();
  });

  test('list returns orders with items sorted by createdAt desc', async () => {
    const { api, orderItems } = installMockDb();
    const { prismaOrderRepo } = await import('../src/repo/prismaOrderRepo');
    const t1 = new Date(Date.now() - 1000);
    const t2 = new Date();
    await api.order.create({ data: { id: 'O-3', address: 'a', state: 'PENDING_VOUCHER', createdAt: t1 } });
    await api.order.create({ data: { id: 'O-4', address: 'b', state: 'PENDING_VOUCHER', createdAt: t2 } });
    await api.orderItem.create({ data: { orderId: 'O-3', sku: 'SKU-A', qty: 1, unitPrice: 100 } });
    const list = await prismaOrderRepo.list();
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list[0].id).toBe('O-4');
    expect(list[1].id).toBe('O-3');
    // ensure items are mapped
    expect(orderItems.get('O-3')!.length).toBe(1);
  });

  test('clear deletes all orders/items', async () => {
    const { api } = installMockDb();
    const { prismaOrderRepo } = await import('../src/repo/prismaOrderRepo');
    await api.order.create({ data: { id: 'O-5', address: 'a', state: 'PENDING_VOUCHER', createdAt: new Date() } });
    await prismaOrderRepo.clear();
    expect(api.order.deleteMany).toHaveBeenCalled();
  });
});