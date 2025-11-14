import { createOrder } from '../src/models/order';
import { orderRepo } from '../src/repo/orderRepo';
import { startVoucherTimeoutWorker, enqueueVoucherTimeout } from '../src/jobs/voucherTimeout';
import { OrderState } from '../src/enums/status';

describe('voucher timeout queue', () => {
  const OLD = { ...process.env };
  beforeAll(() => {
    process.env.QUEUE_DRIVER = 'memory';
    process.env.ENABLE_QUEUE = 'true';
  });
  afterAll(() => {
    process.env = OLD;
  });

  it('cancels pending voucher orders via delayed queue worker when past due', async () => {
    const worker = await startVoucherTimeoutWorker();
    const o = createOrder({ items: [{ sku: 'SKU-Q', qty: 1 }], address: 'Suqian', lockHours: -1 });
    await orderRepo.insert(o);
    await enqueueVoucherTimeout(o);
    await new Promise((r) => setTimeout(r, 20));
    const updated = await orderRepo.get(o.id)!;
    expect(updated!.state).toBe(OrderState.CANCELLED);
    expect(updated!.auditReason).toBe('timeout');
    await worker.stop();
  });
});