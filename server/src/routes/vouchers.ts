import { Router } from 'express';
import config from 'config';
import { ErrorCode, OrderState } from '../enums/status';
import { orderRepo } from '../repo/orderRepo';
import Joi from 'joi';
import { uploadService } from '../services/upload';
import { requireAnyRole } from '../middleware/roleAuth';
import { auditRepo } from '../repo/auditRepo';
import { Role } from '../enums/Role';

const router = Router();

router.post('/vouchers', async (req, res) => {
  const { orderId, files } = req.body || {};
  if (typeof orderId !== 'string' || !Array.isArray(files)) {
    return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid voucher payload' });
  }
  const order = await orderRepo.get(orderId);
  if (!order) {
    return res.status(404).json({ code: ErrorCode.ORDER_NOT_FOUND, message: 'order not found' });
  }
  // 仅允许在待凭证或被驳回状态上传凭证
  if (![OrderState.PENDING_VOUCHER, OrderState.REJECTED].includes(order.state)) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'voucher not allowed in current state' });
  }
  // 校验文件
  const maxFiles = config.get<number>('voucher.maxFiles');
  const maxSizeMB = config.get<number>('voucher.maxSizeMB');
  const allowedTypes = config.get<string[]>('voucher.allowedTypes');
  if (files.length < 1 || files.length > maxFiles) {
    return res.status(400).json({ code: ErrorCode.VOUCHER_FILE_COUNT_EXCEEDED, message: 'invalid file count' });
  }
  for (const f of files) {
    if (!allowedTypes.includes(f.mimeType)) {
      return res.status(400).json({ code: ErrorCode.VOUCHER_FILE_TYPE_INVALID, message: 'invalid mime type' });
    }
    if (f.sizeMB > maxSizeMB) {
      return res.status(400).json({ code: ErrorCode.VOUCHER_FILE_SIZE_EXCEEDED, message: 'file too large' });
    }
  }
  // 状态流转
  order.voucherFiles = files;
  order.state = OrderState.IN_REVIEW;
  await orderRepo.update(order);
  const actor: any = (req as any).user || {};
  await auditRepo.record({
    userId: actor.id || 'unknown',
    action: 'create_voucher',
    targetType: 'order',
    targetId: order.id,
    payload: { files: order.voucherFiles?.map((f: any) => ({ mimeType: f.mimeType, sizeMB: f.sizeMB })) },
  });
  return res.json({ id: order.id, state: order.state });
});

export default router;

// 预签名上传 URL 获取
const presignSchema = Joi.object({
  orderId: Joi.string().required(),
  filename: Joi.string().min(1).max(256).required(),
  contentType: Joi.string()
    .valid(...(config.get<string[]>('voucher.allowedTypes')))
    .required(),
  sizeMB: Joi.number().min(0).max(config.get<number>('voucher.maxSizeMB')).required(),
});

router.post('/vouchers/presign', requireAnyRole([Role.OPERATOR, Role.ADMIN]), async (req, res) => {
  const { error, value } = presignSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid presign payload' });
  }
  const { orderId, filename, contentType } = value as {
    orderId: string;
    filename: string;
    contentType: string;
  };
  const order = await orderRepo.get(orderId);
  if (!order) {
    return res.status(404).json({ code: ErrorCode.ORDER_NOT_FOUND, message: 'order not found' });
  }
  if (![OrderState.PENDING_VOUCHER, OrderState.REJECTED].includes(order.state)) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'voucher not allowed in current state' });
  }
  const objectKey = `vouchers/${orderId}/${Date.now()}_${Math.random().toString(36).slice(2)}_${filename}`;
  const presigned = await uploadService.presign({ objectKey, contentType, expiresInSec: 300 });
  const actor: any = (req as any).user || {};
  await auditRepo.record({
    userId: actor.id || 'unknown',
    action: 'presign_voucher',
    targetType: 'order',
    targetId: order.id,
    payload: { objectKey, contentType },
  });
  return res.json(presigned);
});