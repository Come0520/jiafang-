import { Router } from 'express';
import { OrderState } from '../enums/status';

const router = Router();

// 基础元数据：订单状态枚举
router.get('/meta/status', (_req, res) => {
  res.json({ orderStates: Object.values(OrderState) });
});

export default router;