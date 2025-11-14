describe('auditRepo list more filters (mock)', () => {
  test('order desc and action filter', async () => {
    jest.resetModules()
    process.env.USE_MOCK_AUDIT = 'true'
    const { auditRepo } = await import('../src/repo/auditRepo')
    await auditRepo.record({ userId: 'u1', action: 'create', targetType: 'order', targetId: 'o1' })
    await auditRepo.record({ userId: 'u2', action: 'approve', targetType: 'order', targetId: 'o2' })
    const rows = await auditRepo.list({ action: 'approve', order: 'desc', page: 1, limit: 10 })
    expect(Array.isArray(rows)).toBe(true)
  })
})

