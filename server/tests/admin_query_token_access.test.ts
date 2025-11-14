import request from 'supertest'
import jwt from 'jsonwebtoken'

describe('admin page access via query token', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('access /admin with accessToken query param', async () => {
    const secret = 'test-secret-q'
    process.env.JWT_SECRET = secret
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, secret)
    const { app } = await import('../src/app')
    const res = await request(app).get(`/admin?accessToken=${encodeURIComponent(token)}`)
    expect([200, 304]).toContain(res.status)
  })
})

