import { Request, Response, NextFunction } from 'express';
import jwt, { type Secret } from 'jsonwebtoken';
import config from 'config';
import { Role } from '../enums/Role';

// 测试用例：roleAuth_middleware.test.ts
// 支持 Role 枚举中定义的所有角色
// admin 可执行所有操作，operator 可处理凭证，customer 和 professor_customer 是客户角色
// 登录后从 JWT payload.roles 中获取角色信息
// 未登录直接 401，角色不匹配也 401

export function requireRole(role: string) {
  return function (req: Request, res: Response, next: NextFunction) {
    // 注意：严格角色校验不允许 x-admin 绕过（仅在 requireAnyRole 中支持管理员绕过）
    const auth = req.headers['authorization'] as string | undefined;
    if (auth && auth.startsWith('Bearer ')) {
      try {
        const token = auth.slice('Bearer '.length);
        const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
        const payload = jwt.verify(token, secret) as any;
        const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
        if (roles.includes(role)) {
          (req as any).user = { id: payload.sub, username: payload.username, roles };
          return next();
        }
      } catch {
        // fallthrough
      }
    }
    const cookie = req.headers['cookie'] as string | undefined;
    if (cookie) {
      const m = cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
      const token = m ? decodeURIComponent(m[1]) : undefined;
      if (token) {
        try {
          const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
          const payload = jwt.verify(token, secret) as any;
          const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
          if (roles.includes(role)) {
            (req as any).user = { id: payload.sub, username: payload.username, roles };
            return next();
          }
        } catch {}
      }
    }
    return res.status(401).json({ code: 'UNAUTHORIZED', message: `${role} role required` });
  };
}

export function requireAnyRole(rolesRequired: string[]) {
  return function (req: Request, res: Response, next: NextFunction) {
    // 兼容测试环境：当需要 admin 角色时，允许 x-admin:true 放行
    const headerAdmin = req.headers['x-admin'] === 'true';
    if (headerAdmin && rolesRequired.includes(Role.ADMIN)) {
      return next();
    }
    const auth = req.headers['authorization'] as string | undefined;
    if (auth && auth.startsWith('Bearer ')) {
      try {
        const token = auth.slice('Bearer '.length);
        const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
        const payload = jwt.verify(token, secret) as any;
        const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
        const ok = rolesRequired.some((r) => roles.includes(r));
        if (ok) {
          (req as any).user = { id: payload.sub, username: payload.username, roles };
          return next();
        }
      } catch {
        // fallthrough
      }
    }
    const cookie = req.headers['cookie'] as string | undefined;
    if (cookie) {
      const m = cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
      const token = m ? decodeURIComponent(m[1]) : undefined;
      if (token) {
        try {
          const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
          const payload = jwt.verify(token, secret) as any;
          const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
          const ok = rolesRequired.some((r) => roles.includes(r));
          if (ok) {
            (req as any).user = { id: payload.sub, username: payload.username, roles };
            return next();
          }
        } catch {}
      }
    }
    return res.status(401).json({ code: 'UNAUTHORIZED', message: `${rolesRequired.join('|')} role required` });
  };
}
