import { Router } from 'express';
import { ErrorCode, OrderState } from '../enums/status';
import { orderRepo } from '../repo/orderRepo';
import { requireAdmin } from '../middleware/adminAuth';
import { enqueueShippingNotification } from '../jobs/shippingNotification';

const router = Router();

router.post('/ship/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { carrier, trackingNo } = req.body || {};
  const order = await orderRepo.get(id);
  if (!order) {
    return res.status(404).json({ code: ErrorCode.ORDER_NOT_FOUND, message: 'order not found' });
  }
  if (order.state !== OrderState.PAID_CONFIRMED) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'ship not allowed in current state' });
  }
  const finalCarrier = typeof carrier === 'string' ? carrier : (order.shipping?.carrier || 'SF');
  const finalTrackingNo = typeof trackingNo === 'string' ? trackingNo : (order.shipping?.trackingNo || '');
  if (typeof finalCarrier !== 'string' || finalCarrier.length === 0 || typeof finalTrackingNo !== 'string' || finalTrackingNo.length === 0) {
    return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid shipping payload' });
  }
  order.shipping = { ...(order.shipping || {}), carrier: finalCarrier, trackingNo: finalTrackingNo } as any;
  order.state = OrderState.SHIPPED;
  await orderRepo.update(order);
  try {
    await enqueueShippingNotification(order);
  } catch (_e) {
    // silently ignore notification errors to avoid impacting core flow
  }
  return res.json({ id: order.id, state: order.state, shipping: order.shipping });
});

export default router;