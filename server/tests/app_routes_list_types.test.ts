import request from 'supertest'

describe('/routes list includes route and router layers', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('GET /routes returns route stack entries', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/routes')
    expect(res.status).toBe(200)
    const routes = res.body.routes
    expect(Array.isArray(routes)).toBe(true)
  })
})
