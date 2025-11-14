import { Order, createOrder } from '../models/order';
import { OrderState } from '../enums/status';

// 简易内存订单仓库：用于开发期在无数据库或数据库不可用时提供读写能力
// 注意：这是进程内状态，重启即丢失，仅用于开发调试，不适合生产。

let db: Order[] = (() => {
  try {
    const now = Date.now();
    const mk = (idx: number, sku: string, qty: number, addr: string, user: string, state?: OrderState) => {
      const o = createOrder({ items: [{ sku, qty }], address: addr, lockHours: 24, userId: user });
      if (state) o.state = state;
      const t = new Date(now - idx * 1000 * 60 * 10);
      o.createdAt = t;
      o.updatedAt = t;
      return o;
    };
    const seed: Order[] = [
      mk(1, 'SKU-DEMO-001', 2, '演示地址A', 'demo-user-1', OrderState.PENDING_VOUCHER),
      mk(2, 'SKU-DEMO-002', 1, '演示地址B', 'demo-user-2', OrderState.IN_REVIEW),
      mk(3, 'SKU-DEMO-003', 3, '演示地址C', 'demo-user-1', OrderState.PAID_CONFIRMED),
      mk(4, 'SKU-DEMO-004', 1, '演示地址D', 'demo-user-3', OrderState.SHIPPED),
      mk(5, 'SKU-DEMO-005', 2, '演示地址E', 'demo-user-4', OrderState.COMPLETED),
      mk(6, 'SKU-DEMO-006', 4, '演示地址F', 'demo-user-2', OrderState.REJECTED),
      mk(7, 'SKU-DEMO-007', 1, '演示地址G', 'demo-user-5', OrderState.PENDING_VOUCHER),
      mk(8, 'SKU-DEMO-008', 2, '演示地址H', 'demo-user-6', OrderState.IN_REVIEW),
      mk(9, 'SKU-DEMO-009', 1, '演示地址I', 'demo-user-7', OrderState.PAID_CONFIRMED),
      mk(10, 'SKU-DEMO-010', 3, '演示地址J', 'demo-user-8', OrderState.SHIPPED),
      mk(11, 'SKU-DEMO-011', 5, '演示地址K', 'demo-user-9', OrderState.COMPLETED),
      mk(12, 'SKU-DEMO-012', 2, '演示地址L', 'demo-user-10', OrderState.CANCELLED),
    ];
    return seed;
  } catch {
    return [] as Order[];
  }
})();

function toSafeOrder(o: Order): Order {
  return {
    ...o,
    // 确保日期字段类型正确（避免 JSON 序列化导致的字符串化）
    lockedUntil: o.lockedUntil ? new Date(o.lockedUntil) : null,
    createdAt: new Date(o.createdAt),
    updatedAt: new Date(o.updatedAt),
  };
}

export const mockOrderRepo = {
  async insert(order: Order): Promise<Order> {
    const now = new Date();
    const o: Order = { ...order, createdAt: order.createdAt ?? now, updatedAt: now };
    db.unshift(o);
    return toSafeOrder(o);
  },

  async get(id: string): Promise<Order | null> {
    const o = db.find((x) => x.id === id);
    return o ? toSafeOrder(o) : null;
  },

  async update(order: Order): Promise<Order> {
    const idx = db.findIndex((x) => x.id === order.id);
    if (idx < 0) throw new Error('ORDER_NOT_FOUND');
    const merged: Order = { ...db[idx], ...order, updatedAt: new Date() };
    db[idx] = merged;
    return toSafeOrder(merged);
  },

  async list(): Promise<Order[]> {
    const sorted = [...db].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return sorted.map(toSafeOrder);
  },

  async clear(): Promise<void> {
    db = [];
  },
};

export default mockOrderRepo;