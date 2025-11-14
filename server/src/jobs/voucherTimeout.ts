import { createQueue, createWorker } from './queue';
import { orderRepo } from '../repo/orderRepo';
import { Order } from '../models/order';
import { OrderState } from '../enums/status';

const QUEUE_NAME = 'voucher-timeout';

/**
 * Enqueue a delayed timeout job for an order. When the delay elapses,
 * the worker will cancel the order if it is still PENDING_VOUCHER and lockedUntil has passed.
 */
export async function enqueueVoucherTimeout(order: Order) {
  const q = await createQueue(QUEUE_NAME);
  const now = Date.now();
  const when = order.lockedUntil ? order.lockedUntil.getTime() : now;
  const delayMs = Math.max(0, when - now);
  await q.add('timeout', { orderId: order.id }, { delay: delayMs });
}

export async function startVoucherTimeoutWorker() {
  const worker = await createWorker(QUEUE_NAME, async (data: any) => {
    const { orderId } = data || {};
    if (!orderId) return;
    const o = await orderRepo.get(orderId);
    if (!o) return;
    const now = new Date();
    if (o.state === OrderState.PENDING_VOUCHER && o.lockedUntil && o.lockedUntil <= now) {
      o.state = OrderState.CANCELLED;
      o.auditReason = 'timeout';
      o.lockedUntil = null;
      await orderRepo.update(o);
    }
  });
  await worker.start();
  return worker;
}