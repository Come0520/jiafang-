import { Router } from 'express';
import Joi from 'joi';
import { ErrorCode, OrderState } from '../enums/status';
import { orderRepo } from '../repo/orderRepo';
import { requireAdmin } from '../middleware/adminAuth';
import { auditRepo } from '../repo/auditRepo';
import { shippingProvider } from '../services/shippingProvider';

const router = Router();

const payloadSchema = Joi.object({
  carrier: Joi.string().valid('SF').default('SF'),
  labelFormat: Joi.string().valid('PDF', 'PNG').default('PDF'),
  weight: Joi.number().min(0).optional(),
  insuredAmount: Joi.number().min(0).optional(),
});

// 生成电子面单（管理员）
router.post('/waybill/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { error, value } = payloadSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid waybill payload' });
  }
  const order = await orderRepo.get(id);
  if (!order) {
    return res.status(404).json({ code: ErrorCode.ORDER_NOT_FOUND, message: 'order not found' });
  }
  if (order.state !== OrderState.PAID_CONFIRMED) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'waybill not allowed in current state' });
  }
  const { carrier, labelFormat, weight, insuredAmount } = value as {
    carrier: 'SF';
    labelFormat: 'PDF' | 'PNG';
    weight?: number;
    insuredAmount?: number;
  };
  const result = await shippingProvider.createWaybill(order, { carrier, labelFormat, weight, insuredAmount });
  order.shipping = {
    carrier: 'SF',
    trackingNo: result.trackingNo,
    carrierCode: result.carrierCode,
    labelUrl: result.labelUrl,
    labelFormat: result.labelFormat,
    weight,
    insuredAmount,
  } as any;
  await orderRepo.update(order);

  const actor: any = (req as any).user || {};
  try {
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'waybill_create',
      targetType: 'order',
      targetId: order.id,
      payload: { carrier, trackingNo: result.trackingNo, labelUrl: result.labelUrl },
    });
  } catch {
    // 忽略审计异常
  }

  return res.json({ id: order.id, shipping: order.shipping });
});

export default router;