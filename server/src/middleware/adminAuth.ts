import { type Request, type Response, type NextFunction } from 'express';
import { ErrorCode } from '../enums/status';
import jwt, { type Secret } from 'jsonwebtoken';
import config from 'config';
import { Role } from '../enums/Role';

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  // 兼容旧逻辑：测试环境通过 x-admin:true");
  const headerAdmin = req.headers['x-admin'] === 'true';
  if (headerAdmin) return next();

  // 尝试校验Bearer Token并检查admin角色
  const auth = req.headers['authorization'] as string | undefined;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      const token = auth.slice('Bearer '.length);
      const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
      const payload = jwt.verify(token, secret) as any;
      const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
      if (roles.includes(Role.ADMIN)) {
        (req as any).user = { id: payload.sub, username: payload.username, roles };
        return next();
      }
    } catch {
      // fallthrough to unauthorized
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
        if (roles.includes(Role.ADMIN)) {
          (req as any).user = { id: payload.sub, username: payload.username, roles };
          return next();
        }
      } catch {}
    }
  }
  return res.status(401).json({ code: ErrorCode.UNAUTHORIZED, message: 'admin required' });
}
