import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { requireAdmin } from '../middleware/adminAuth';
import { productRepo } from '../repo/productRepo';
import { auditRepo } from '../repo/auditRepo';

const router = Router();

const adminOpsLimiter = (() => {
  try {
    const cfg = (require('config') as typeof import('config')).has('rateLimitAdminOps')
      ? ((require('config') as typeof import('config')).get<{ windowMs: number; maxRequests: number }>('rateLimitAdminOps'))
      : ((require('config') as typeof import('config')).get<{ windowMs: number; maxRequests: number }>('rateLimit'));
    return rateLimit({ windowMs: cfg.windowMs, max: cfg.maxRequests, standardHeaders: true, legacyHeaders: false });
  } catch {
    return rateLimit({ windowMs: 60_000, max: 60, standardHeaders: true, legacyHeaders: false });
  }
})();

const dimensionsSchema = Joi.object({
  length: Joi.number().min(0).required(),
  width: Joi.number().min(0).required(),
  height: Joi.number().min(0).required(),
});

const detailBlockImage = Joi.object({ type: Joi.string().valid('image').required(), url: Joi.string().uri().required(), alt: Joi.string().optional() });
const detailBlockText = Joi.object({ type: Joi.string().valid('text').required(), content: Joi.string().min(1).required() });
const detailBlockTable = Joi.object({
  type: Joi.string().valid('table').required(),
  rows: Joi.array().items(Joi.object({ label: Joi.string().required(), value: Joi.string().required() })).min(1).required(),
});
const detailBlockVideo = Joi.object({ type: Joi.string().valid('video').required(), url: Joi.string().uri().required() });

const detailBlockSchema = Joi.alternatives().try(detailBlockImage, detailBlockText, detailBlockTable, detailBlockVideo);

const skuSchema = Joi.object({
  sku: Joi.string().min(1).max(64).required(),
  spec: Joi.string().max(128).optional(),
  price: Joi.number().min(0).required(),
  stock: Joi.number().integer().min(0).required(),
  compareAtPrice: Joi.number().min(0).optional(),
  barcode: Joi.string().max(64).optional(),
  images: Joi.array().items(Joi.string().uri()).optional(),
  attributes: Joi.object().pattern(Joi.string(), Joi.string()).optional(),
  weight: Joi.number().min(0).optional(),
  dimensions: dimensionsSchema.optional(),
  safetyStock: Joi.number().integer().min(0).optional(),
  leadTimeDays: Joi.number().integer().min(0).optional(),
});

const createSchema = Joi.object({
  id: Joi.string().optional(),
  name: Joi.string().min(1).max(128).required(),
  images: Joi.array().items(Joi.string().uri()).default([]),
  mainImage: Joi.string().uri().optional(),
  gallery: Joi.array().items(Joi.string().uri()).optional(),
  videoUrl: Joi.string().uri().optional(),
  attachments: Joi.array().items(Joi.string().uri()).optional(),
  unit: Joi.string().max(32).optional(),
  skus: Joi.array().items(skuSchema).min(1).required(),
  category: Joi.string().max(64).optional(),
  categoryPath: Joi.array().items(Joi.string().max(64)).optional(),
  subtitle: Joi.string().max(128).optional(),
  brand: Joi.string().max(64).optional(),
  tags: Joi.array().items(Joi.string().max(32)).optional(),
  status: Joi.string().valid('draft', 'active', 'archived').optional(),
  visibility: Joi.array().items(Joi.string().max(32)).optional(),
  description: Joi.string().max(4096).optional(),
  detailHtml: Joi.string().max(20000).optional(),
  detailBlocks: Joi.array().items(detailBlockSchema).optional(),
  slug: Joi.string().max(128).optional(),
  metaTitle: Joi.string().max(128).optional(),
  metaDescription: Joi.string().max(256).optional(),
  weight: Joi.number().min(0).optional(),
  dimensions: dimensionsSchema.optional(),
  shippingClass: Joi.string().max(64).optional(),
  compareAtPrice: Joi.number().min(0).optional(),
});

const updateSchema = Joi.object({
  name: Joi.string().min(1).max(128).optional(),
  images: Joi.array().items(Joi.string().uri()).optional(),
  mainImage: Joi.string().uri().optional(),
  gallery: Joi.array().items(Joi.string().uri()).optional(),
  videoUrl: Joi.string().uri().optional(),
  attachments: Joi.array().items(Joi.string().uri()).optional(),
  unit: Joi.string().max(32).optional(),
  skus: Joi.array().items(skuSchema).optional(),
  category: Joi.string().max(64).optional(),
  categoryPath: Joi.array().items(Joi.string().max(64)).optional(),
  subtitle: Joi.string().max(128).optional(),
  brand: Joi.string().max(64).optional(),
  tags: Joi.array().items(Joi.string().max(32)).optional(),
  status: Joi.string().valid('draft', 'active', 'archived').optional(),
  visibility: Joi.array().items(Joi.string().max(32)).optional(),
  description: Joi.string().max(4096).optional(),
  detailHtml: Joi.string().max(20000).optional(),
  detailBlocks: Joi.array().items(detailBlockSchema).optional(),
  slug: Joi.string().max(128).optional(),
  metaTitle: Joi.string().max(128).optional(),
  metaDescription: Joi.string().max(256).optional(),
  weight: Joi.number().min(0).optional(),
  dimensions: dimensionsSchema.optional(),
  shippingClass: Joi.string().max(64).optional(),
  compareAtPrice: Joi.number().min(0).optional(),
});

// 创建商品
router.post('/admin/products', requireAdmin, adminOpsLimiter, async (req, res) => {
  const { error, value } = createSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  try {
    const created = await productRepo.insert(value);
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'create_product',
      targetType: 'product',
      targetId: created.id,
      payload: { name: created.name, skus: created.skus.map((s: any) => ({ sku: s.sku, price: s.price })) },
    });
    return res.status(201).json(created);
  } catch {
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'create product failed' });
  }
});

// 更新商品
router.put('/admin/products/:id', requireAdmin, adminOpsLimiter, async (req, res) => {
  const { error, value } = updateSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const id = String(req.params.id);
  try {
    const updated = await productRepo.update(id, value);
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'update_product',
      targetType: 'product',
      targetId: updated.id,
      payload: { name: updated.name },
    });
    return res.json(updated);
  } catch (e: any) {
    if (e && e.message === 'PRODUCT_NOT_FOUND') {
      return res.status(404).json({ code: 'PRODUCT_NOT_FOUND', message: 'product not found' });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'update product failed' });
  }
});

// 删除商品
router.delete('/admin/products/:id', requireAdmin, adminOpsLimiter, async (req, res) => {
  const id = String(req.params.id);
  const current = await productRepo.get(id);
  if (!current) {
    return res.status(404).json({ code: 'PRODUCT_NOT_FOUND', message: 'product not found' });
  }
  try {
    const ok = await productRepo.delete(id);
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'delete_product',
      targetType: 'product',
      targetId: id,
      payload: { name: current.name },
    });
    return res.status(ok ? 204 : 500).send(ok ? '' : { code: 'SERVER_ERROR', message: 'delete failed' } as any);
  } catch {
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'delete product failed' });
  }
});

export default router;