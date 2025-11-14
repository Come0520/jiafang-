import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt, { type SignOptions, type Secret, type JwtPayload } from 'jsonwebtoken';
import type { StringValue } from 'ms';
import Joi from 'joi';
import config from 'config';
import { compare } from 'bcrypt';
import { userRepo } from '../repo/userRepo';
import { Role } from '../enums/Role';

// WeChat Mini Program login: jscode2session
type WeappSession = {
  openid?: string;
  unionid?: string;
  session_key?: string;
  errcode?: number;
  errmsg?: string;
};
async function weappCode2Session(code: string): Promise<WeappSession> {
  try {
    const appid = (process.env.WEAPP_APPID || (config.has('weapp.appid') ? config.get<string>('weapp.appid') : '')) as string;
    const secret = (process.env.WEAPP_SECRET || (config.has('weapp.secret') ? config.get<string>('weapp.secret') : '')) as string;
    if (!appid || !secret) return { errcode: 500, errmsg: 'weapp config missing' };
    const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${encodeURIComponent(appid)}&secret=${encodeURIComponent(secret)}&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`;
    // Node 18+ may provide global fetch; for broader compatibility, fallback to https if absent
    async function httpGetJson(u: string): Promise<any> {
      const g: any = globalThis as any;
      if (typeof g.fetch === 'function') {
        const resp = await g.fetch(u, { method: 'GET' });
        return await resp.json();
      }
      const https = await import('node:https');
      const { URL } = await import('node:url');
      const target = new URL(u);
      return await new Promise((resolve, reject) => {
        const req = (https as any).get(target, (res: any) => {
          let text = '';
          try { res.setEncoding('utf8'); } catch (_e) { /* ignore */ }
          res.on('data', (chunk: any) => { text += String(chunk); });
          res.on('end', () => {
            try {
              const json = JSON.parse(text);
              resolve(json);
            } catch (err) {
              reject(err);
            }
          });
        });
        req.on('error', reject);
      });
    }
    const data = (await httpGetJson(url)) as WeappSession;
    return data;
  } catch (e: any) {
    return { errcode: 500, errmsg: e?.message || 'weapp request failed' };
  }
}

const router = Router();

// 登录限流：使用独立配置，默认读取 rateLimitLogin，否则回退到全局 rateLimit
const loginLimiter = (() => {
  try {
    const cfg = config.has('rateLimitLogin')
      ? (config.get<{ windowMs: number; maxRequests: number }>('rateLimitLogin'))
      : (config.get<{ windowMs: number; maxRequests: number }>('rateLimit'));
    return rateLimit({
      windowMs: cfg.windowMs,
      limit: cfg.maxRequests,
      standardHeaders: true,
      legacyHeaders: false,
    });
  } catch {
    return rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
  }
})();

const loginSchema = Joi.object({
  username: Joi.string().min(2).max(64).required(),
  password: Joi.string().min(6).max(128).required(),
});

const registerSchema = Joi.object({
  username: Joi.string().min(2).max(64).required(),
  password: Joi.string().min(6).max(128).required(),
});

router.post('/auth/login', loginLimiter, async (req, res) => {
  const { error, value } = loginSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { username, password } = value as { username: string; password: string };
  try {
    // 开发环境本地管理员后门（可选）：当启用时允许无需数据库的登录
    const devAdminEnabled = (process.env.DEV_ADMIN_ENABLED === 'true') || (config.has('devAdmin.enabled') ? (config.get<boolean>('devAdmin.enabled')) : false);
    const devAdminUser = process.env.DEV_ADMIN_USER || (config.has('devAdmin.username') ? (config.get<string>('devAdmin.username')) : 'admin');
    const devAdminPass = process.env.DEV_ADMIN_PASS || (config.has('devAdmin.password') ? (config.get<string>('devAdmin.password')) : 'admin123');
    if (devAdminEnabled && username === devAdminUser && password === devAdminPass) {
      const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
      const expiresIn = config.get<string>('jwt.expiresIn') as unknown as StringValue;
      const options: SignOptions = { expiresIn };
      const token = jwt.sign({ sub: 'dev-admin', username: devAdminUser, roles: [Role.ADMIN] }, secret, options);
      return res.json({ accessToken: token, expiresIn, mode: 'devAdmin' });
    }

    const user = await userRepo.findByUsername(username);
    if (!user) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'invalid credentials' });
    }
    // 账号被停用：拒绝登录
    if ((user as any).disabledAt) {
      return res.status(403).json({ code: 'ACCOUNT_DISABLED', message: 'account is disabled' });
    }
    const ok = await compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'invalid credentials' });
    }
    const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
    const expiresIn = config.get<string>('jwt.expiresIn') as unknown as StringValue;
    const options: SignOptions = { expiresIn };
    const token = jwt.sign({ sub: user.id, username: user.username, roles: user.roles }, secret, options);
    return res.json({ accessToken: token, expiresIn });
  } catch (e: any) {
    // 优雅处理数据库初始化或连接异常：返回 503，并携带 traceId 便于排查
    const isDbInitError = (err: any) => {
      const name = err?.name || '';
      const code = err?.code || '';
      const msg = err?.message || '';
      return (
        name.includes('PrismaClientInitializationError') ||
        code === 'P1001' ||
        msg.includes('P1001') ||
        msg.includes('Unable to establish a connection')
      );
    };
    const traceId = (res.locals as any)?.traceId;
    if (isDbInitError(e)) {
      return res.status(503).json({ code: 'DB_UNAVAILABLE', message: 'service temporarily unavailable', traceId });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'login failed', traceId });
  }
});

// 用户信息查询：基于JWT解析当前用户
router.get('/auth/me', (req, res) => {
  const auth = req.headers['authorization'] as string | undefined;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'token required' });
  }
  try {
    const token = auth.slice('Bearer '.length);
    const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
    const payload = jwt.verify(token, secret) as JwtPayload & { username?: string; roles?: string[] };
    const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
    return res.json({ id: payload.sub, username: payload.username, roles });
  } catch {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'invalid token' });
  }
});

// 用户注册：默认授予 operator 角色，并返回登录令牌
router.post('/auth/register', async (req, res) => {
  const { error, value } = registerSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'invalid payload' });
  }
  const { username, password } = value as { username: string; password: string };
  try {
    const user = await userRepo.createUser(username, password, [Role.OPERATOR]);
    const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
    const expiresIn = config.get<string>('jwt.expiresIn') as unknown as StringValue;
    const options: SignOptions = { expiresIn };
    const token = jwt.sign({ sub: user.id, username: user.username, roles: user.roles }, secret, options);
    return res.status(201).json({ accessToken: token, expiresIn });
  } catch (e: any) {
    if (e && e.message === 'USER_EXISTS') {
      return res.status(409).json({ code: 'USER_EXISTS', message: 'username already taken' });
    }
    // 数据库故障优雅降级
    const name = e?.name || '';
    const code = e?.code || '';
    const msg = e?.message || '';
    const traceId = (res.locals as any)?.traceId;
    if (name.includes('PrismaClientInitializationError') || code === 'P1001' || msg.includes('P1001')) {
      return res.status(503).json({ code: 'DB_UNAVAILABLE', message: 'service temporarily unavailable', traceId });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'registration failed', traceId });
  }
});

// 微信小程序登录：通过 wx.login(code) 交换 openid/unionid，创建或返回客户账号
router.post('/auth/weapp-login', loginLimiter, async (req, res) => {
  const code = typeof (req.body || {}).code === 'string' ? (req.body as any).code : '';
  if (!code) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'code required' });
  }
  try {
    const enabled = process.env.WEAPP_ENABLED === 'true' || (config.has('weapp.enabled') ? config.get<boolean>('weapp.enabled') : true);
    if (!enabled) {
      return res.status(503).json({ code: 'WEAPP_DISABLED', message: 'weapp login disabled' });
    }
    const session = await weappCode2Session(code);
    if (!session || !session.openid) {
      const msg = session?.errmsg || 'weapp session failed';
      const errcode = session?.errcode || 400;
      return res.status(400).json({ code: 'WEAPP_CODE_INVALID', message: msg, errcode });
    }
    const openid = session.openid as string;
    const unionid = (session.unionid || '') as string;
    const username = unionid ? `wx_${unionid}` : `wx_${openid}`;
    let user = await userRepo.findByUsername(username);
    if (!user) {
      // 初次登录创建客户账号，默认无价格权限（需后台审批）
      const randomPass = `wx_${Math.random().toString(36).slice(2, 10)}`;
      user = await userRepo.createUser(username, randomPass, [Role.CUSTOMER]);
    } else {
      // 发现已有账号但缺少 customer 角色则补齐（不更动其他角色）
      if (!Array.isArray(user.roles) || !user.roles.includes(Role.CUSTOMER)) {
      const nextRoles = Array.from(new Set([...(user.roles || []), Role.CUSTOMER]));
        try {
          user = await userRepo.updateRoles(user.username, nextRoles);
        } catch {
          // 忽略角色更新失败
        }
      }
    }
    const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
    const expiresIn = config.get<string>('jwt.expiresIn') as unknown as StringValue;
    const options: SignOptions = { expiresIn };
    const token = jwt.sign({ sub: user.id, username: user.username, roles: user.roles, weapp: { openid, unionid: unionid || undefined } }, secret, options);
    return res.json({ accessToken: token, expiresIn });
  } catch (e: any) {
    const name = e?.name || '';
    const code = e?.code || '';
    const msg = e?.message || '';
    const traceId = (res.locals as any)?.traceId;
    if (name.includes('PrismaClientInitializationError') || code === 'P1001' || msg.includes('P1001')) {
      return res.status(503).json({ code: 'DB_UNAVAILABLE', message: 'service temporarily unavailable', traceId });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'weapp login failed', traceId });
  }
});

export default router;
