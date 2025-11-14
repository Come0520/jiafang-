describe('userRepo selects prisma when USE_MOCK_USERS!=true', () => {
  test('non-mock branch', async () => {
    jest.resetModules()
    delete process.env.USE_MOCK_USERS
    const sentinel = { _kind: 'prismaUserRepo' }
    jest.doMock('../src/repo/prismaUserRepo', () => ({ prismaUserRepo: sentinel }))
    const { userRepo } = await import('../src/repo/userRepo')
    expect(userRepo).toBe(sentinel as any)
  })
})

