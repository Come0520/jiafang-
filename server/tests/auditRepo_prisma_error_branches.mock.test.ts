describe('auditRepo prisma error capture', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('record catches prisma create error without throwing', async () => {
    process.env.NODE_ENV = 'production'
    process.env.USE_MOCK_AUDIT = 'false'
    const dbMock: any = { auditLog: { create: jest.fn().mockRejectedValue(new Error('db error')) } }
    jest.doMock('../src/db/prisma', () => ({ db: dbMock }))
    const { auditRepo } = await import('../src/repo/auditRepo')
    await expect(auditRepo.record({ userId: 'u', action: 'x', targetType: 'order' })).resolves.toBeUndefined()
  })
})

