import { orderRepo } from '../repo/orderRepo';
import { OrderState } from '../enums/status';

export async function sweep() {
  const now = new Date();
  const orders = await orderRepo.list();
  for (const o of orders) {
    if (o.state === OrderState.PENDING_VOUCHER && o.lockedUntil && o.lockedUntil <= now) {
      o.state = OrderState.CANCELLED;
      o.auditReason = 'timeout';
      o.lockedUntil = null;
      await orderRepo.update(o);
    }
  }
}

export function startScheduler(intervalMs = 60000) {
  setInterval(async () => {
    try {
      await sweep();
    } catch (_e) {
      // swallow errors to avoid crashing scheduler; real impl should log
    }
  }, intervalMs);
}