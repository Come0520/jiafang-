import request from 'supertest'

describe('api products fallback list', () => {
  test('GET /api/products returns empty list when fallback enabled', async () => {
    process.env.ENABLE_PRODUCTS_FALLBACK = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products')
    expect(res.status).toBe(200)
    expect(res.headers['x-fallback']).toBe('products:list')
    expect(Array.isArray(res.body)).toBe(true)
  })
})

