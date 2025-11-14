import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { requireAdmin } from '../middleware/adminAuth';
import { requireRole, requireAnyRole } from '../middleware/roleAuth';
import { userRepo } from '../repo/userRepo';
import { auditRepo } from '../repo/auditRepo';
import { Role, USER_MANAGEMENT_ROLES } from '../enums/Role';

const router = Router();

// 管理操作限流：创建用户与更新角色应用更严格的 limiter
const adminOpsLimiter = (() => {
  try {
  const cfg = (require('config') as typeof import('config')).has('rateLimitAdminOps')
  ? ((require('config') as typeof import('config')).get<{ windowMs: number; maxRequests: number }>('rateLimitAdminOps'))
  : ((require('config') as typeof import('config')).get<{ windowMs: number; maxRequests: number }>('rateLimit'));
  return rateLimit({ windowMs: cfg.windowMs, limit: cfg.maxRequests, standardHeaders: true, legacyHeaders: false });
  } catch {
    return rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false });
  }
})();

const createSchema = Joi.object({
  username: Joi.string().min(2).max(64).required(),
  password: Joi.string().min(6).max(128).required(),
  roles: Joi.array().items(Joi.string().valid(...USER_MANAGEMENT_ROLES)).default([Role.OPERATOR]),
});

const updateRolesSchema = Joi.object({
  roles: Joi.array().items(Joi.string().valid(...USER_MANAGEMENT_ROLES)).min(1).required(),
});

const updateStatusSchema = Joi.object({
  disabled: Joi.boolean().required(),
});

const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().min(6).max(128).required(),
  newPassword: Joi.string().min(6).max(128).required(),
});

const resetPasswordSchema = Joi.object({
  newPassword: Joi.string().min(6).max(128).required(),
});

const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  q: Joi.string().max(64).optional(),
  format: Joi.string().valid('array', 'object').default('array'),
  role: Joi.string().valid(...USER_MANAGEMENT_ROLES).optional(),
  sort: Joi.string().valid('createdAt', 'username').optional(),
  order: Joi.string().valid('asc', 'desc').optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

// 管理员创建用户
router.post('/users', requireAdmin, adminOpsLimiter, async (req, res) => {
  const { error, value } = createSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { username, password, roles } = value as { username: string; password: string; roles: string[] };
  try {
    const u = await userRepo.createUser(username, password, roles);
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'create_user',
      targetType: 'user',
      targetId: u.username,
      payload: { roles: u.roles },
    });
    return res.status(201).json({ id: u.id, username: u.username, roles: u.roles });
  } catch (e: any) {
    if (e && e.message === 'USER_EXISTS') {
      return res.status(409).json({ code: 'USER_EXISTS', message: 'username already taken' });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'create user failed' });
  }
});

// 用户修改自己的密码 - 所有已登录用户都可以修改自己的密码
router.post('/users/me/password', requireAnyRole([Role.ADMIN, Role.OPERATOR, Role.CUSTOMER, Role.PROFESSOR_CUSTOMER]), async (req, res) => {
  const { error, value } = changePasswordSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { oldPassword, newPassword } = value as { oldPassword: string; newPassword: string };
  
  // 验证用户是否已登录
  const user = (req as any).user;
  if (!user || !user.username) {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'unauthorized' });
  }
  
  try {
    // 验证旧密码是否正确
    const dbUser = await userRepo.findByUsername(user.username);
    if (!dbUser) {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }
    
    const bcrypt = require('bcrypt');
    const passwordMatch = await bcrypt.compare(oldPassword, dbUser.passwordHash);
    if (!passwordMatch) {
      return res.status(400).json({ code: 'INVALID_OLD_PASSWORD', message: 'old password is incorrect' });
    }
    
    // 更新密码
    await userRepo.updatePassword(user.username, newPassword);
    
    // 记录审计日志
    await auditRepo.record({
      userId: user.id,
      action: 'change_password_self',
      targetType: 'user',
      targetId: user.username,
      payload: { changed: true },
    });
    
    return res.json({ message: 'password changed successfully' });
  } catch {
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'change password failed' });
  }
});

// 管理员重置用户密码 - 仅管理员可操作
router.post('/users/:username/password', requireRole(Role.ADMIN), adminOpsLimiter, async (req, res) => {
  const { error, value } = resetPasswordSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { newPassword } = value as { newPassword: string };
  const username = req.params.username;
  
  try {
    // 更新用户密码
    const updatedUser = await userRepo.updatePassword(username, newPassword);
    
    // 记录审计日志
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'reset_password',
      targetType: 'user',
      targetId: username,
      payload: { changed: true },
    });
    
    return res.json({ 
      id: updatedUser.id, 
      username: updatedUser.username, 
      message: 'password reset successfully' 
    });
  } catch (e: any) {
    if (e && e.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'reset password failed' });
  }
});

export default router;

// 管理员更新用户角色
router.patch('/users/:username/roles', requireAdmin, adminOpsLimiter, async (req, res) => {
  const { error, value } = updateRolesSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { roles } = value as { roles: string[] };
  const username = req.params.username;
  try {
    const u = await userRepo.updateRoles(username, roles);
    const actor: any = (req as any).user || {};
    await auditRepo.record({
      userId: actor.id || 'unknown',
      action: 'update_roles',
      targetType: 'user',
      targetId: u.username,
      payload: { roles: u.roles },
    });
    return res.json({ id: u.id, username: u.username, roles: u.roles });
  } catch (e: any) {
    if (e && e.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'update roles failed' });
  }
});

// 管理员删除用户
router.delete('/users/:username', requireAdmin, adminOpsLimiter, async (req, res) => {
  const username = req.params.username;
  try {
    // 不允许删除自身
    const actor: any = (req as any).user || {};
    if (actor && actor.username === username) {
      return res.status(400).json({ code: 'DELETE_SELF_FORBIDDEN', message: 'cannot delete yourself' });
    }

    // 目标是否存在
    const target = await userRepo.findByUsername(username);
    if (!target) {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }

    // 保护最后一个管理员
    const isAdmin = Array.isArray(target.roles) && target.roles.includes(Role.ADMIN);
    if (isAdmin) {
      const adminTotal = await userRepo.count({ role: Role.ADMIN as any });
      if (adminTotal <= 1) {
        return res.status(400).json({ code: 'LAST_ADMIN_FORBIDDEN', message: 'cannot delete the last admin' });
      }
    }

    const ok = await (userRepo as any).delete(username);
    if (!ok) {
      return res.status(500).json({ code: 'SERVER_ERROR', message: 'delete user failed' });
    }

    // 审计日志
    await auditRepo.record({
      userId: actor?.id || 'unknown',
      action: 'delete_user',
      targetType: 'user',
      targetId: username,
      payload: { deleted: true },
    });

    return res.status(204).send('');
  } catch {
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'delete user failed' });
  }
});

// 管理员启用/停用用户（软删除）
router.patch('/users/:username/status', requireAdmin, adminOpsLimiter, async (req, res) => {
  const { error, value } = updateStatusSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { disabled } = value as { disabled: boolean };
  const username = req.params.username;
  try {
    const actor: any = (req as any).user || {};
    if (actor && actor.username === username && disabled) {
      return res.status(400).json({ code: 'DISABLE_SELF_FORBIDDEN', message: 'cannot disable yourself' });
    }

    const target = await userRepo.findByUsername(username);
    if (!target) {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }

    // 保护最后一个管理员：不允许将最后一个管理员停用
    const isAdmin = Array.isArray(target.roles) && target.roles.includes(Role.ADMIN);
    if (disabled && isAdmin) {
      const adminTotal = await userRepo.count({ role: Role.ADMIN as any });
      if (adminTotal <= 1) {
        return res.status(400).json({ code: 'LAST_ADMIN_FORBIDDEN', message: 'cannot disable the last admin' });
      }
    }

    const updated = disabled ? await (userRepo as any).disable(username) : await (userRepo as any).enable(username);
    await auditRepo.record({
      userId: actor?.id || 'unknown',
      action: disabled ? 'disable_user' : 'enable_user',
      targetType: 'user',
      targetId: username,
      payload: { disabled },
    });
    return res.json({ id: updated.id, username: updated.username, roles: updated.roles, disabled: !!updated.disabledAt });
  } catch (e: any) {
    if (e && e.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'update status failed' });
  }
});

// 管理员获取用户列表
router.get('/users', requireAdmin, async (req, res) => {
  try { res.set('Cache-Control', 'no-store'); } catch {}
  const { error, value } = listQuerySchema.validate(req.query || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid query' });
  }
  const { page, limit, q, format, role, sort, order, from, to } = value as {
    page?: number;
    limit?: number;
    q?: string;
    format?: 'array' | 'object';
    role?: Role.ADMIN | Role.OPERATOR;
    sort?: 'createdAt' | 'username';
    order?: 'asc' | 'desc';
    from?: Date;
    to?: Date;
  };
  try {
    const [list, total] = await Promise.all([
      userRepo.list({ page, limit, q, role, sort, order, from, to }),
      userRepo.count({ q, role, from, to }),
    ]);
    res.set('X-Total-Count', String(total));

    const items = list.map((u) => ({ id: u.id, username: u.username, roles: u.roles, disabled: !!(u as any).disabledAt }));
    if (format === 'object') {
      return res.json({ items, total, page: page ?? 1, limit: limit ?? items.length });
    }
    return res.json(items);
  } catch {
    // 数据库不可用：降级为空列表并返回 X-Total-Count: 0
    try { res.setHeader('x-fallback', 'users:list'); } catch (_e) { /* ignore header set errors */ }
    res.set('X-Total-Count', '0');
    if (format === 'object') {
      return res.json({ items: [], total: 0, page: page ?? 1, limit: limit ?? 0 });
    }
    return res.json([]);
  }
});

// 管理员获取用户详情
router.get('/users/:username', requireAdmin, async (req, res) => {
  const u = await userRepo.findByUsername(req.params.username);
  if (!u) {
    return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'user not found' });
  }
  return res.json({ id: u.id, username: u.username, roles: u.roles, createdAt: u.createdAt, updatedAt: u.updatedAt });
});
