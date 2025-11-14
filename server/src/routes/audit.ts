import { Router } from 'express';
import Joi from 'joi';
import { ErrorCode, OrderState } from '../enums/status';
import { orderRepo } from '../repo/orderRepo';
import { requireAdmin } from '../middleware/adminAuth';
import { requireAnyRole } from '../middleware/roleAuth';
import { auditRepo } from '../repo/auditRepo';
import { Role } from '../enums/Role';

const router = Router();

router.post('/audit/:id', requireAnyRole([Role.REVIEWER, Role.ADMIN]), async (req, res) => {
  const { id } = req.params;
  const { action, reason, address, shipping } = req.body || {};
  const order = await orderRepo.get(id);
  if (!order) {
    return res.status(404).json({ code: ErrorCode.ORDER_NOT_FOUND, message: 'order not found' });
  }
  if (order.state !== OrderState.IN_REVIEW) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'audit not allowed in current state' });
  }
  if (action === 'approve') {
    if (!Array.isArray(order.voucherFiles) || order.voucherFiles.length === 0) {
      return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'voucher required to approve' });
    }
  }
  if (action === 'approve') {
    order.state = OrderState.PAID_CONFIRMED;
    order.auditReason = undefined;
    if (typeof address === 'string' && address.length > 0) {
      order.address = address;
    }
    if (shipping && typeof shipping === 'object') {
      const next: any = order.shipping || {};
      if (typeof shipping.carrier === 'string') next.carrier = shipping.carrier;
      if (typeof shipping.labelFormat === 'string') next.labelFormat = shipping.labelFormat;
      if (typeof shipping.recipientName === 'string') next.recipientName = shipping.recipientName;
      if (typeof shipping.recipientPhone === 'string') next.recipientPhone = shipping.recipientPhone;
      order.shipping = next;
    }
  } else if (action === 'reject') {
    order.state = OrderState.REJECTED;
    order.auditReason = typeof reason === 'string' ? reason : 'rejected';
  } else {
    return res.status(400).json({ code: ErrorCode.INVALID_ACTION, message: 'invalid audit action' });
  }
  await orderRepo.update(order);
  // 审计写入（不影响业务返回）
  const actor: any = (req as any).user || {};
  const traceId = (req as any).traceId || (res.locals as any)?.traceId;
  try {
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: action === 'approve' ? 'audit_approve' : 'audit_reject',
      targetType: 'order',
      targetId: order.id,
      payload: action === 'reject' ? { reason: order.auditReason, traceId } : { traceId },
    });
  } catch {
    // 忽略审计异常，避免影响主流程
  }
  return res.json({ id: order.id, state: order.state });
});

export default router;

// 审计日志查询（管理员）
const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  action: Joi.string().optional(),
  targetType: Joi.string().optional(),
  targetId: Joi.string().optional(),
  userId: Joi.string().optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
  order: Joi.string().valid('asc', 'desc').optional(),
  format: Joi.string().valid('array', 'object').default('array'),
});

router.get('/audit/logs', requireAdmin, async (req, res) => {
  const { error, value } = listQuerySchema.validate(req.query || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid query' });
  }
  const { page, limit, action, targetType, targetId, userId, from, to, order, format } = value as {
    page?: number;
    limit?: number;
    action?: string;
    targetType?: string;
    targetId?: string;
    userId?: string;
    from?: Date;
    to?: Date;
    order?: 'asc' | 'desc';
    format?: 'array' | 'object';
  };

  const [items, total] = await Promise.all([
    auditRepo.list({ page, limit, action, targetType, targetId, userId, from, to, order }),
    auditRepo.count({ action, targetType, targetId, userId, from, to }),
  ]);
  res.set('X-Total-Count', String(total));

  const payload = items.map((l) => ({
    id: l.id,
    userId: l.userId,
    action: l.action,
    targetType: l.targetType,
    targetId: l.targetId,
    payload: l.payload,
    createdAt: l.createdAt,
  }));

  if (format === 'object') {
    return res.json({ items: payload, total, page: page ?? 1, limit: limit ?? payload.length });
  }
  return res.json(payload);
});
