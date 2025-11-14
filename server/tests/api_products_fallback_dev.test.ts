import request from 'supertest'

describe('api products fallback dev path', () => {
  test('GET /api/products/dev returns empty list when fallback enabled', async () => {
    process.env.ENABLE_PRODUCTS_FALLBACK = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products/dev')
    expect(res.status).toBe(200)
    expect(res.headers['x-fallback']).toBe('products:list')
    expect(Array.isArray(res.body)).toBe(true)
  })
})

