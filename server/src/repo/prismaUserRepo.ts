import { db as prisma } from '../db/prisma';
import { hashSync } from 'bcrypt';
import { Role } from '../enums/Role';

export type User = {
  id: string;
  username: string;
  passwordHash: string;
  roles: string[];
  disabledAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

// 由于 IDE 类型生成滞后引发的委托属性报错，进行一次性类型降级以消除诊断问题。
// 运行时 Prisma 客户端已包含 user 委托，此处仅为类型适配，不改变行为。
const db = prisma as any;

function toUser(row: any): User | null {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    roles: Array.isArray(row.roles) ? (row.roles as string[]) : (row.roles ? (row.roles as any) : []),
    disabledAt: row.disabledAt ? new Date(row.disabledAt) : null,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  } as User;
}

async function ensureSeed() {
  // 预置管理员与操作员账号（若不存在则创建）
  const admin = await db.user.findUnique({ where: { username: 'admin' } });
    if (!admin) {
      await db.user.create({
        data: {
          username: 'admin',
          passwordHash: hashSync('admin123', 10),
          roles: [Role.ADMIN] as any,
        },
      });
    }
    const operator = await db.user.findUnique({ where: { username: 'operator' } });
    if (!operator) {
      await db.user.create({
        data: {
          username: 'operator',
          passwordHash: hashSync('op123456', 10),
          roles: [Role.OPERATOR] as any,
        },
      });
    }
}

// 触发种子（不阻塞后续操作）；允许通过环境变量禁用，避免开发期无数据库导致噪音
if ((process.env.USE_MOCK_USERS !== 'true') && (process.env.DISABLE_DB_SEED !== 'true')) {
  ensureSeed().catch(() => {});
}

export const prismaUserRepo = {
  async findByUsername(username: string): Promise<User | null> {
    const row = await db.user.findUnique({ where: { username } });
    return toUser(row);
  },
  async updatePassword(username: string, newPassword: string): Promise<User> {
    const exists = await db.user.findUnique({ where: { username } });
    if (!exists) {
      throw new Error('USER_NOT_FOUND');
    }
    const row = await db.user.update({
      where: { username },
      data: { passwordHash: hashSync(newPassword, 10) },
    });
    return toUser(row)!;
  },
  async createUser(username: string, rawPassword: string, roles: string[] = [Role.OPERATOR]): Promise<User> {
    const exists = await db.user.findUnique({ where: { username } });
    if (exists) {
      throw new Error('USER_EXISTS');
    }
    const row = await db.user.create({
      data: {
        username,
        passwordHash: hashSync(rawPassword, 10),
        roles: roles as any,
      },
    });
    return toUser(row)!;
  },
  async updateRoles(username: string, roles: string[]): Promise<User> {
    const exists = await db.user.findUnique({ where: { username } });
    if (!exists) {
      throw new Error('USER_NOT_FOUND');
    }
    const row = await db.user.update({
      where: { username },
      data: { roles: roles as any },
    });
    return toUser(row)!;
  },
  async delete(username: string): Promise<boolean> {
    try {
      await db.user.delete({ where: { username } });
      return true;
    } catch {
      // 用户不存在或数据库错误时返回 false
      return false;
    }
  },
  async disable(username: string): Promise<User> {
    const exists = await db.user.findUnique({ where: { username } });
    if (!exists) throw new Error('USER_NOT_FOUND');
    const row = await db.user.update({ where: { username }, data: { disabledAt: new Date() } });
    return toUser(row)!;
  },
  async enable(username: string): Promise<User> {
    const exists = await db.user.findUnique({ where: { username } });
    if (!exists) throw new Error('USER_NOT_FOUND');
    const row = await db.user.update({ where: { username }, data: { disabledAt: null } });
    return toUser(row)!;
  },
  async list(opts: {
    page?: number;
    limit?: number;
    q?: string;
    role?: Role.ADMIN | Role.OPERATOR;
    sort?: 'createdAt' | 'username';
    order?: 'asc' | 'desc';
    from?: Date;
    to?: Date;
  } = {}): Promise<User[]> {
    const { page, limit, q, role, sort = 'createdAt', order = 'desc', from, to } = opts || {};
    const where: any = {};
    if (q) where.username = { contains: q };
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = from;
      if (to) where.createdAt.lte = to;
    }

    // 角色过滤：roles 为 JSON 字段，为保持兼容性与简化实现，采用应用层过滤（Postgres JSONB 可进一步优化）。
    if (role) {
      const rowsAll = await db.user.findMany({ where, orderBy: { [sort]: order } });
      const filtered = rowsAll.filter((r: any) => Array.isArray(r.roles) ? r.roles.includes(role) : (r.roles || []).includes(role));
      const start = page && limit ? (page - 1) * limit : 0;
      const end = page && limit ? start + limit : undefined;
      return (filtered.slice(start, end)).map((r: any) => toUser(r)!) as User[];
    }

    const skip = page && limit ? (page - 1) * limit : undefined;
    const take = limit || undefined;
    const rows = await db.user.findMany({ where, orderBy: { [sort]: order }, skip, take });
    return rows.map((r: any) => toUser(r)!) as User[];
  },
  async count(opts: { q?: string; role?: Role.ADMIN | Role.OPERATOR; from?: Date; to?: Date } = {}): Promise<number> {
    const { q, role, from, to } = opts || {};
    const where: any = {};
    if (q) where.username = { contains: q };
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = from;
      if (to) where.createdAt.lte = to;
    }
    if (role) {
      const rowsAll = await db.user.findMany({ where });
      const total = rowsAll.filter((r: any) => Array.isArray(r.roles) ? r.roles.includes(role) : (r.roles || []).includes(role)).length;
      return total as number;
    }
    const total = await db.user.count({ where });
    return total as number;
  },
};