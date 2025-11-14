import { Router } from 'express';
import { requireRole } from '../middleware/roleAuth';
import { Role } from '../enums/Role';

const router = Router();

// 示例：需要 operator 角色的简单接口
router.get('/operator/ping', requireRole(Role.OPERATOR), (req, res) => {
  return res.json({ ok: true });
});

export default router;