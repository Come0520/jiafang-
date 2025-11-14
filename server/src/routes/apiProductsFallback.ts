import { Router } from 'express';

const router = Router();

// 最小可用降级：返回空商品列表，避免前端加载失败
router.get('/products', (_req, res) => {
  res.setHeader('x-fallback', 'products:list');
  return res.status(200).json([]);
});

router.get('/products/dev', (_req, res) => {
  res.setHeader('x-fallback', 'products:list');
  return res.status(200).json([]);
});

export default router;