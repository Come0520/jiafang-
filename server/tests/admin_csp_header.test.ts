import request from 'supertest'
import jwt from 'jsonwebtoken'

describe('admin CSP header for /admin', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('admin sets CSP on /admin', async () => {
    const secret = 'csp-secret-2'
    process.env.JWT_SECRET = secret
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, secret)
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin').set('Authorization', `Bearer ${token}`)
    expect([200, 304]).toContain(res.status)
    expect(typeof res.headers['content-security-policy']).toBe('string')
  })
})

