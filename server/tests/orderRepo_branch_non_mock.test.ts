describe('orderRepo selects prisma when not test and USE_MOCK_ORDERS!=true', () => {
  test('non-mock branch', async () => {
    jest.resetModules()
    process.env.NODE_ENV = 'production'
    delete process.env.USE_MOCK_ORDERS
    const sentinel = { _kind: 'prismaOrderRepo' }
    jest.doMock('../src/repo/prismaOrderRepo', () => ({ prismaOrderRepo: sentinel }))
    const { orderRepo } = await import('../src/repo/orderRepo')
    expect(orderRepo).toBe(sentinel as any)
  })
})

