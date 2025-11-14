import { jest } from '@jest/globals'
import { Role } from '../src/enums/Role'

describe('prismaUserRepo branches', () => {
  let prismaUserRepo: typeof import('../src/repo/prismaUserRepo').prismaUserRepo

  const dbMock: any = {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    }
  }

  beforeEach(async () => {
    jest.resetModules()
    process.env.USE_MOCK_USERS = 'true'
    jest.doMock('../src/db/prisma', () => ({ db: dbMock }))
    prismaUserRepo = (await import('../src/repo/prismaUserRepo')).prismaUserRepo
    dbMock.user.findUnique.mockReset()
    dbMock.user.findMany.mockReset()
    dbMock.user.count.mockReset()
    dbMock.user.create.mockReset()
    dbMock.user.update.mockReset()
    dbMock.user.delete.mockReset()
  })

  test('findByUsername maps user', async () => {
    dbMock.user.findUnique.mockResolvedValue({ id: 'u1', username: 'u', passwordHash: 'h', roles: [Role.ADMIN], createdAt: new Date(), updatedAt: new Date() })
    const ret = await prismaUserRepo.findByUsername('u')
    expect(ret?.username).toBe('u')
    expect(ret?.roles).toContain(Role.ADMIN)
  })

  test('updatePassword throws when user not found', async () => {
    dbMock.user.findUnique.mockResolvedValue(null)
    await expect(prismaUserRepo.updatePassword('x', 'n')).rejects.toThrow('USER_NOT_FOUND')
  })

  test('updatePassword updates when user exists', async () => {
    dbMock.user.findUnique.mockResolvedValue({ id: 'u', username: 'u' })
    dbMock.user.update.mockResolvedValue({ id: 'u', username: 'u', passwordHash: 'new', roles: [], createdAt: new Date(), updatedAt: new Date() })
    const ret = await prismaUserRepo.updatePassword('u', 'newpass')
    expect(ret.username).toBe('u')
  })

  test('createUser throws when exists', async () => {
    dbMock.user.findUnique.mockResolvedValue({ id: 'u1' })
    await expect(prismaUserRepo.createUser('u', 'p')).rejects.toThrow('USER_EXISTS')
  })

  test('createUser creates when not exists', async () => {
    dbMock.user.findUnique.mockResolvedValue(null)
    dbMock.user.create.mockResolvedValue({ id: 'u2', username: 'u2', passwordHash: 'h', roles: [Role.OPERATOR], createdAt: new Date(), updatedAt: new Date() })
    const ret = await prismaUserRepo.createUser('u2', 'p2', [Role.OPERATOR])
    expect(ret.roles).toContain(Role.OPERATOR)
  })

  test('updateRoles throws when user not found', async () => {
    dbMock.user.findUnique.mockResolvedValue(null)
    await expect(prismaUserRepo.updateRoles('u', [Role.OPERATOR])).rejects.toThrow('USER_NOT_FOUND')
  })

  test('updateRoles updates when user exists', async () => {
    dbMock.user.findUnique.mockResolvedValue({ id: 'u', username: 'u' })
    dbMock.user.update.mockResolvedValue({ id: 'u', username: 'u', passwordHash: 'h', roles: [Role.ADMIN], createdAt: new Date(), updatedAt: new Date() })
    const ret = await prismaUserRepo.updateRoles('u', [Role.ADMIN])
    expect(ret.roles).toContain(Role.ADMIN)
  })

  test('disable/enable throw when user not found', async () => {
    dbMock.user.findUnique.mockResolvedValue(null)
    await expect(prismaUserRepo.disable('u')).rejects.toThrow('USER_NOT_FOUND')
    dbMock.user.findUnique.mockResolvedValue(null)
    await expect(prismaUserRepo.enable('u')).rejects.toThrow('USER_NOT_FOUND')
  })

  test('list filters by role and paginates', async () => {
    const rows = [
      { id: '1', username: 'a', roles: [Role.ADMIN], createdAt: new Date(), updatedAt: new Date(), passwordHash: '' },
      { id: '2', username: 'b', roles: [Role.OPERATOR], createdAt: new Date(), updatedAt: new Date(), passwordHash: '' },
      { id: '3', username: 'c', roles: [Role.ADMIN], createdAt: new Date(), updatedAt: new Date(), passwordHash: '' }
    ]
    dbMock.user.findMany.mockResolvedValue(rows)
    const page1 = await prismaUserRepo.list({ role: Role.ADMIN, page: 1, limit: 1, order: 'asc', sort: 'username' })
    expect(page1.length).toBe(1)
    const page2 = await prismaUserRepo.list({ role: Role.ADMIN, page: 2, limit: 1 })
    expect(page2.length).toBe(1)
  })

  test('list without role uses skip/take', async () => {
    const rows = [
      { id: '1', username: 'a', roles: [], createdAt: new Date(), updatedAt: new Date(), passwordHash: '' },
      { id: '2', username: 'b', roles: [], createdAt: new Date(), updatedAt: new Date(), passwordHash: '' }
    ]
    dbMock.user.findMany.mockResolvedValue(rows)
    const ret = await prismaUserRepo.list({ page: 1, limit: 2 })
    expect(ret.length).toBe(2)
  })

  test('count with role filter', async () => {
    const rows = [
      { id: '1', username: 'a', roles: [Role.ADMIN] },
      { id: '2', username: 'b', roles: [Role.OPERATOR] }
    ]
    dbMock.user.findMany.mockResolvedValue(rows as any)
    const totalAdmin = await prismaUserRepo.count({ role: Role.ADMIN })
    expect(totalAdmin).toBe(1)
  })

  test('count without role uses db count', async () => {
    dbMock.user.count.mockResolvedValue(3)
    const total = await prismaUserRepo.count({})
    expect(total).toBe(3)
  })

  test('delete returns false on error', async () => {
    dbMock.user.delete.mockRejectedValue(new Error('not found'))
    const ok = await prismaUserRepo.delete('nope')
    expect(ok).toBe(false)
  })
})
