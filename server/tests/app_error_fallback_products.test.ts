import request from 'supertest'

describe('error middleware fallback for products', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('GET /api/products errors and returns fallback empty list when enabled', async () => {
    process.env.ENABLE_PRODUCTS_FALLBACK = 'true'
    process.env.TEST_ERR_PRODUCTS = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
    expect(res.headers['x-fallback']).toBe('products:list')
  })
})

