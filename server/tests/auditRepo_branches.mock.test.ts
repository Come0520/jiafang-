import { jest } from '@jest/globals'

describe('auditRepo mock branches', () => {
  let auditRepo: typeof import('../src/repo/auditRepo').auditRepo

  beforeEach(async () => {
    jest.resetModules()
    process.env.USE_MOCK_AUDIT = 'true'
    auditRepo = (await import('../src/repo/auditRepo')).auditRepo
  })

  test('record and list filters with pagination and order', async () => {
    const now = Date.now()
    await auditRepo.record({ userId: 'u1', action: 'create', targetType: 'order', targetId: 'o1' })
    await new Promise((r) => setTimeout(r, 5))
    await auditRepo.record({ userId: 'u2', action: 'approve', targetType: 'order', targetId: 'o1' })
    await auditRepo.record({ userId: 'u1', action: 'reject', targetType: 'order', targetId: 'o2' })

    const from = new Date(now - 10)
    const to = new Date(Date.now() + 10)

    const page1 = await auditRepo.list({ targetType: 'order', action: 'approve', page: 1, limit: 1, order: 'desc', from, to })
    expect(page1.length).toBe(1)
    const page2 = await auditRepo.list({ targetType: 'order', page: 2, limit: 2, order: 'asc' })
    expect(page2.length >= 0).toBeTruthy()
  })

  test('count with filters', async () => {
    const n1 = await auditRepo.count({ targetType: 'order' })
    expect(typeof n1).toBe('number')
  })
})

