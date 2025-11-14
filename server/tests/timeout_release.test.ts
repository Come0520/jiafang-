import { createOrder } from '../src/models/order';
import { orderRepo } from '../src/repo/orderRepo';
import { sweep } from '../src/jobs/inventory';
import { OrderState } from '../src/enums/status';

describe('inventory timeout release', () => {
  it('cancels pending voucher orders after lockedUntil passed', async () => {
    const o = createOrder({ items: [{ sku: 'SKU-T', qty: 1 }], address: 'Wuxi', lockHours: -1 });
    await orderRepo.insert(o);
    expect(o.state).toBe(OrderState.PENDING_VOUCHER);
    await sweep();
    const updated = await orderRepo.get(o.id)!;
    expect(updated!.state).toBe(OrderState.CANCELLED);
    expect(updated!.lockedUntil).toBeNull();
    expect(updated!.auditReason).toBe('timeout');
  });

  it('keeps orders if not timed out', async () => {
    const o = createOrder({ items: [{ sku: 'SKU-T2', qty: 1 }], address: 'Xuzhou', lockHours: 1 });
    await orderRepo.insert(o);
    await sweep();
    const updated = await orderRepo.get(o.id)!;
    expect(updated!.state).toBe(OrderState.PENDING_VOUCHER);
    expect(updated!.lockedUntil).not.toBeNull();
  });
});