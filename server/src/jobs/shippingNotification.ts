import { Order } from '../models/order';
import { createQueue, createWorker } from './queue';

const QUEUE_NAME = 'shipping-notifications';

export async function enqueueShippingNotification(order: Order) {
  const q = await createQueue(QUEUE_NAME);
  await q.add('ship', { orderId: order.id, shipping: order.shipping });
}

export async function startShippingNotificationWorker() {
  const worker = await createWorker(QUEUE_NAME, async (data: any) => {
    // placeholder processor: real implementation would push to wechat subscription or email
    void data;
  });
  await worker.start();
  return worker;
}