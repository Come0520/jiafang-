import request from 'supertest'

describe('app env-controlled branches', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('ENABLE_PRODUCTS_FALLBACK serves empty list with header', async () => {
    process.env.ENABLE_PRODUCTS_FALLBACK = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
    expect(res.headers['x-fallback']).toBe('products:list')
  })

  test('ENABLE_PRODUCTS_FALLBACK matches nested path', async () => {
    process.env.ENABLE_PRODUCTS_FALLBACK = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products/any/path')
    expect(res.status).toBe(200)
    expect(res.headers['x-fallback']).toBe('products:list')
  })

  test('verifyAdminFromReq redirects without token and serves page with admin token', async () => {
    const { app } = await import('../src/app')
    const resNo = await request(app).get('/admin')
    expect(resNo.status).toBe(302)

    // forge admin JWT
    const jwt = (await import('jsonwebtoken')).default
    const secret = 'test-secret'
    process.env.JWT_SECRET = secret
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, secret)
    const resAdmin = await request(app).get('/admin').set('Authorization', `Bearer ${token}`)
    expect([200, 304]).toContain(resAdmin.status)
  })
})
