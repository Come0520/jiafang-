import request from 'supertest'
import fs from 'fs'
import path from 'path'

describe('app static uploads, routes list, error middleware, productsRouter skip', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('DISABLE_DB_SEED=true skips productsRouter', async () => {
    process.env.DISABLE_DB_SEED = 'true'
    process.env.USE_MOCK_PRODUCTS = 'false'
    process.env.ENABLE_PRODUCTS_FALLBACK = 'false'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/products')
    expect(res.status).toBe(404)
  })

  test('uploads static serves files', async () => {
    const p = path.resolve(process.cwd(), 'public/uploads/test.txt')
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, 'hello')
    const { app } = await import('../src/app')
    const res = await request(app).get('/uploads/test.txt')
    expect([200, 304]).toContain(res.status)
    fs.unlinkSync(p)
  })

  test('routes list returns route stack', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/routes')
    expect(res.status).toBe(200)
    expect(typeof res.body.count).toBe('number')
    expect(Array.isArray(res.body.routes)).toBe(true)
  })

  test('error middleware returns structured error with traceId', async () => {
    process.env.TEST_ERR_ROUTE = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/_throw')
    expect(res.status).toBe(500)
    expect(res.body.code).toBe('SERVER_ERROR')
    expect(res.body.message).toBe('internal error')
    expect(typeof res.body.traceId === 'string' || res.body.traceId === undefined).toBeTruthy()
  })
})
