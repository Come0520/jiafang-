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

function clone<T>(v: T): T { return JSON.parse(JSON.stringify(v)); }

let users: User[] = (() => {
  const now = Date.now();
  const mk = (idx: number, id: string, username: string, pass: string, roles: string[]) => {
    const t = new Date(now - idx * 1000 * 60 * 15);
    return {
      id,
      username,
      passwordHash: hashSync(pass, 10),
      roles: Array.from(new Set(roles)),
      disabledAt: null,
      createdAt: t,
      updatedAt: t,
    } as User;
  };
  return [
    mk(1, 'u-admin', 'admin', 'admin123', [Role.ADMIN]),
    mk(2, 'u-operator', 'operator', 'op123456', [Role.OPERATOR]),
    mk(3, 'u-reviewer-1', 'reviewer1', 'rev123456', [Role.REVIEWER]),
    mk(4, 'u-reviewer-2', 'reviewer2', 'rev123456', [Role.REVIEWER]),
    mk(5, 'u-staff-1', 'staff1', 'staff1234', [Role.OPERATOR, Role.REVIEWER]),
    mk(6, 'u-customer-1', 'customer1', 'cust12345', [Role.CUSTOMER]),
    mk(7, 'u-customer-2', 'customer2', 'cust12345', [Role.CUSTOMER, Role.PRICE_ACCESS]),
    mk(8, 'u-customer-3', 'customer3', 'cust12345', [Role.CUSTOMER]),
    mk(9, 'u-customer-4', 'customer4', 'cust12345', [Role.CUSTOMER]),
    mk(10, 'u-customer-5', 'customer5', 'cust12345', [Role.CUSTOMER]),
    mk(11, 'u-guest-1', 'guest1', 'guest1234', []),
    mk(12, 'u-guest-2', 'guest2', 'guest1234', []),
  ];
})();

export const mockUserRepo = {
  async findByUsername(username: string): Promise<User | null> {
    const u = users.find((x) => x.username === username);
    return u ? clone(u) : null;
  },
  
  async updatePassword(username: string, newPassword: string): Promise<User> {
    const idx = users.findIndex((x) => x.username === username);
    if (idx < 0) throw new Error('USER_NOT_FOUND');
    const next: User = { ...users[idx], passwordHash: hashSync(newPassword, 10), updatedAt: new Date() };
    users[idx] = next;
    return clone(next);
  },

  async createUser(username: string, rawPassword: string, roles: string[] = [Role.OPERATOR]): Promise<User> {
    const exists = users.some((x) => x.username === username);
    if (exists) throw new Error('USER_EXISTS');
    const now = new Date();
    const u: User = {
      id: `u_${Math.random().toString(36).slice(2, 10)}`,
      username,
      passwordHash: hashSync(rawPassword, 10),
      roles: Array.from(new Set(roles)),
      createdAt: now,
      updatedAt: now,
    };
    users.unshift(u);
    return clone(u);
  },

  async updateRoles(username: string, roles: string[]): Promise<User> {
    const idx = users.findIndex((x) => x.username === username);
    if (idx < 0) throw new Error('USER_NOT_FOUND');
    const next: User = { ...users[idx], roles: Array.from(new Set(roles)), updatedAt: new Date() };
    users[idx] = next;
    return clone(next);
  },

  async delete(username: string): Promise<boolean> {
    const before = users.length;
    users = users.filter((x) => x.username !== username);
    return users.length < before;
  },

  async disable(username: string): Promise<User> {
    const idx = users.findIndex((x) => x.username === username);
    if (idx < 0) throw new Error('USER_NOT_FOUND');
    const next: User = { ...users[idx], disabledAt: new Date(), updatedAt: new Date() };
    users[idx] = next;
    return clone(next);
  },

  async enable(username: string): Promise<User> {
    const idx = users.findIndex((x) => x.username === username);
    if (idx < 0) throw new Error('USER_NOT_FOUND');
    const next: User = { ...users[idx], disabledAt: null, updatedAt: new Date() };
    users[idx] = next;
    return clone(next);
  },

  async list(opts: {
    page?: number;
    limit?: number;
    q?: string;
    role?: Role.ADMIN | Role.OPERATOR | Role.REVIEWER;
    sort?: 'createdAt' | 'username';
    order?: 'asc' | 'desc';
    from?: Date;
    to?: Date;
  } = {}): Promise<User[]> {
    const { page, limit, q, role, sort = 'createdAt', order = 'desc', from, to } = opts || {};
    let filtered = users.slice();
    if (q) filtered = filtered.filter((u) => u.username.includes(q));
    if (from) filtered = filtered.filter((u) => u.createdAt >= from);
    if (to) filtered = filtered.filter((u) => u.createdAt <= to);
    if (role) filtered = filtered.filter((u) => Array.isArray(u.roles) && u.roles.includes(role));
    filtered.sort((a, b) => {
      if (sort === 'username') {
        return order === 'asc' ? a.username.localeCompare(b.username) : b.username.localeCompare(a.username);
      }
      return order === 'asc' ? a.createdAt.getTime() - b.createdAt.getTime() : b.createdAt.getTime() - a.createdAt.getTime();
    });
    const start = page && limit ? (page - 1) * limit : 0;
    const end = page && limit ? start + limit : undefined;
    return clone(filtered.slice(start, end));
  },

  async count(opts: { q?: string; role?: Role.ADMIN | Role.OPERATOR | Role.REVIEWER; from?: Date; to?: Date } = {}): Promise<number> {
    const list = await this.list({ ...opts, page: undefined, limit: undefined, sort: 'createdAt', order: 'desc' });
    return list.length;
  },
};

export default mockUserRepo;