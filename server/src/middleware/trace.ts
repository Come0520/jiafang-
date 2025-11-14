import { randomUUID } from 'crypto';
import { Request, Response, NextFunction } from 'express';

export function attachTraceId(req: Request, res: Response, next: NextFunction) {
  const traceId = randomUUID();
  // 保持响应头以兼容现有用例与前端获取
  res.setHeader('x-trace-id', traceId);
  // 注入上下文，便于在路由/仓库层写入审计或日志关联
  (res.locals as any).traceId = traceId;
  (req as any).traceId = traceId;
  next();
}