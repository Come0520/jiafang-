import { db as prisma } from '../db/prisma';
import { randomUUID } from 'crypto';

export type AuditLog = {
  id: string;
  userId: string;
  action: string;
  targetType: string;
  targetId?: string;
  payload?: any;
  createdAt: Date;
};

// 类型生成可能滞后，使用 any 以避免委托属性诊断问题
const db = prisma as any;

// 统一要求使用 Prisma 迁移创建审计表（Supabase Postgres），不再支持 SQLite 兜底。

// 在测试环境或设置 USE_MOCK_AUDIT=true 时，使用内存审计仓库，避免依赖真实数据库
const useMock = process.env.NODE_ENV === 'test' || process.env.USE_MOCK_AUDIT === 'true';

let memLogs: AuditLog[] = [];

const prismaImpl = {
  async record(opts: {
    userId: string;
    username?: string;
    action: string;
    targetType: string;
    targetId?: string;
    payload?: any;
  }): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          userId: opts.userId,
          action: opts.action,
          targetType: opts.targetType,
          targetId: opts.targetId ?? null,
          payload: opts.payload ?? undefined,
        },
      });
    } catch (e) {
      // 写入失败不影响业务操作，记录一次警告
      // eslint-disable-next-line no-console
      console.warn('[auditRepo] record failed:', e);
    }
  },

  async list(filter: {
    targetType?: string;
    targetId?: string;
    action?: string;
    userId?: string;
    from?: Date;
    to?: Date;
    limit?: number;
    page?: number;
    order?: 'asc' | 'desc';
  }): Promise<AuditLog[]> {
    const where: any = {};
    if (filter.targetType) where.targetType = filter.targetType;
    if (filter.targetId) where.targetId = filter.targetId;
    if (filter.action) where.action = filter.action;
    if (filter.userId) where.userId = filter.userId;
    if (filter.from || filter.to) {
      where.createdAt = {};
      if (filter.from) where.createdAt.gte = filter.from;
      if (filter.to) where.createdAt.lte = filter.to;
    }
    const take = filter.limit ?? 50;
    const page = filter.page ?? 1;
    const skip = (page - 1) * take;
    const orderBy = { createdAt: filter.order === 'asc' ? 'asc' : 'desc' } as any;
    const rows: any[] = await db.auditLog.findMany({ where, orderBy, skip, take });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      action: r.action,
      targetType: r.targetType,
      targetId: r.targetId ?? undefined,
      payload: r.payload ?? undefined,
      createdAt: new Date(r.createdAt),
    }));
  },

  async count(filter: {
    targetType?: string;
    targetId?: string;
    action?: string;
    userId?: string;
    from?: Date;
    to?: Date;
  }): Promise<number> {
    const where: any = {};
    if (filter.targetType) where.targetType = filter.targetType;
    if (filter.targetId) where.targetId = filter.targetId;
    if (filter.action) where.action = filter.action;
    if (filter.userId) where.userId = filter.userId;
    if (filter.from || filter.to) {
      where.createdAt = {};
      if (filter.from) where.createdAt.gte = filter.from;
      if (filter.to) where.createdAt.lte = filter.to;
    }
    const total = await db.auditLog.count({ where });
    return total as number;
  },
};

const mockImpl = {
  async record(opts: {
    userId: string;
    username?: string;
    action: string;
    targetType: string;
    targetId?: string;
    payload?: any;
  }): Promise<void> {
    const now = new Date();
    const log: AuditLog = {
      id: randomUUID(),
      userId: opts.userId,
      action: opts.action,
      targetType: opts.targetType,
      targetId: opts.targetId,
      payload: opts.payload,
      createdAt: now,
    };
    memLogs.push(log);
  },

  async list(filter: {
    targetType?: string;
    targetId?: string;
    action?: string;
    userId?: string;
    from?: Date;
    to?: Date;
    limit?: number;
    page?: number;
    order?: 'asc' | 'desc';
  }): Promise<AuditLog[]> {
    const take = filter.limit ?? 50;
    const page = filter.page ?? 1;
    const skip = (page - 1) * take;
    let rows = memLogs.filter((r) => {
      if (filter.targetType && r.targetType !== filter.targetType) return false;
      if (filter.targetId && r.targetId !== filter.targetId) return false;
      if (filter.action && r.action !== filter.action) return false;
      if (filter.userId && r.userId !== filter.userId) return false;
      if (filter.from && r.createdAt < filter.from) return false;
      if (filter.to && r.createdAt > filter.to) return false;
      return true;
    });
    rows = rows.sort((a, b) => {
      const dir = filter.order === 'asc' ? 1 : -1;
      return dir * (a.createdAt.getTime() - b.createdAt.getTime());
    });
    return rows.slice(skip, skip + take);
  },

  async count(filter: {
    targetType?: string;
    targetId?: string;
    action?: string;
    userId?: string;
    from?: Date;
    to?: Date;
  }): Promise<number> {
    const rows = await mockImpl.list({ ...filter, limit: Number.MAX_SAFE_INTEGER, page: 1 });
    return rows.length;
  },
};

export const auditRepo = useMock ? mockImpl : prismaImpl;