import { jest } from '@jest/globals';
import { Role } from '../src/enums/Role';

describe('userRepo unit with mocked prisma db', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  function seedUsers() {
    const now = new Date();
    return [
      { id: 'U1', username: 'admin', passwordHash: 'ph1', roles: ['admin'], createdAt: new Date(now.getTime() - 86400000), updatedAt: now },
      { id: 'U2', username: 'operator', passwordHash: 'ph2', roles: ['operator'], createdAt: new Date(now.getTime() - 3600000), updatedAt: now },
      { id: 'U3', username: 'reviewer', passwordHash: 'ph3', roles: ['reviewer'], createdAt: new Date(now.getTime() - 7200000), updatedAt: now },
    ];
  }

  function installMockDb(initial = seedUsers()) {
    const users = new Map<string, any>();
    for (const u of initial) users.set(u.username, { ...u });
    const api = {
      user: {
        findUnique: async ({ where: { username } }: any) => users.get(username) || null,
        create: async ({ data }: any) => {
          if (users.has(data.username)) throw Object.assign(new Error('USER_EXISTS'), { code: undefined });
          const row = { id: `U${users.size + 1}`, username: data.username, passwordHash: data.passwordHash, roles: data.roles || [], createdAt: new Date(), updatedAt: new Date() };
          users.set(row.username, row);
          return row;
        },
        update: async ({ where: { username }, data }: any) => {
          const row = users.get(username);
          if (!row) throw Object.assign(new Error('USER_NOT_FOUND'), { code: undefined });
          const updated = { ...row, roles: data.roles, updatedAt: new Date() };
          users.set(username, updated);
          return updated;
        },
        findMany: async ({ where, orderBy, skip, take }: any) => {
          let arr = Array.from(users.values());
          if (where?.username?.contains) {
            arr = arr.filter((u) => u.username.includes(where.username.contains));
          }
          if (where?.createdAt) {
            if (where.createdAt.gte) arr = arr.filter((u) => u.createdAt >= where.createdAt.gte);
            if (where.createdAt.lte) arr = arr.filter((u) => u.createdAt <= where.createdAt.lte);
          }
          if (orderBy) {
            const key = Object.keys(orderBy)[0];
            const dir = (orderBy as any)[key];
            arr = arr.sort((a, b) => (a[key] < b[key] ? (dir === 'asc' ? -1 : 1) : (a[key] > b[key] ? (dir === 'asc' ? 1 : -1) : 0)));
          }
          if (typeof skip === 'number') arr = arr.slice(skip);
          if (typeof take === 'number') arr = arr.slice(0, take);
          return arr;
        },
        count: async ({ where }: any) => {
          let arr = Array.from(users.values());
          if (where?.username?.contains) {
            arr = arr.filter((u) => u.username.includes(where.username.contains));
          }
          if (where?.createdAt) {
            if (where.createdAt.gte) arr = arr.filter((u) => u.createdAt >= where.createdAt.gte);
            if (where.createdAt.lte) arr = arr.filter((u) => u.createdAt <= where.createdAt.lte);
          }
          return arr.length;
        },
      },
      $queryRawUnsafe: async () => [],
      $executeRawUnsafe: async () => void 0,
    };
    jest.doMock('../src/db/prisma', () => ({ db: api }));
  }

  test('findByUsername returns user and null for missing', async () => {
    installMockDb();
    const { userRepo } = await import('../src/repo/userRepo');
    const u1 = await userRepo.findByUsername('admin');
    expect(u1?.username).toBe('admin');
    const u0 = await userRepo.findByUsername('ghost');
    expect(u0).toBeNull();
  });

  test('createUser creates and rejects duplicate', async () => {
    installMockDb();
    const { userRepo } = await import('../src/repo/userRepo');
    const created = await userRepo.createUser('newuser', 'pass', ['operator']);
    expect(created.username).toBe('newuser');
    await expect(userRepo.createUser('newuser', 'pass', ['operator'])).rejects.toThrow('USER_EXISTS');
  });

  test('updateRoles updates and handles not found', async () => {
    installMockDb();
    const { userRepo } = await import('../src/repo/userRepo');
    const updated = await userRepo.updateRoles('operator', ['reviewer']);
    expect(updated.roles).toEqual(['reviewer']);
    await expect(userRepo.updateRoles('ghost', ['admin'])).rejects.toThrow('USER_NOT_FOUND');
  });

  test('list and count support filters, pagination, role filtering', async () => {
    installMockDb();
    const { userRepo } = await import('../src/repo/userRepo');
    const listAll = await userRepo.list({});
    expect(listAll.length).toBeGreaterThanOrEqual(3);
    const listQ = await userRepo.list({ q: 'er' });
    expect(listQ.some((u) => u.username.includes('er'))).toBe(true);
    const now = new Date();
    const recent = await userRepo.list({ from: new Date(now.getTime() - 4000000) });
    expect(recent.length).toBeLessThanOrEqual(listAll.length);
    const roleOp = await userRepo.list({ role: Role.OPERATOR, sort: 'username', order: 'asc', page: 1, limit: 2 });
    expect(roleOp.every((u) => u.roles.includes('operator'))).toBe(true);
    const cntAdmin = await userRepo.count({ role: Role.ADMIN });
    expect(cntAdmin).toBeGreaterThanOrEqual(1);
  });
});