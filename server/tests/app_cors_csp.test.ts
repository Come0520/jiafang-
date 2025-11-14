import request from 'supertest'
import jwt from 'jsonwebtoken'

describe('app CORS whitelist and admin CSP', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('CORS allowed origin adds header', async () => {
    process.env.CORS_ORIGINS = 'https://allowed.example.com'
    const { app } = await import('../src/app')
    const resOk = await request(app).get('/health').set('Origin', 'https://allowed.example.com')
    expect(resOk.headers['access-control-allow-origin']).toBe('https://allowed.example.com')
  })

  test('admin page sets CSP header on /admin/ with token', async () => {
    const secret = 'csp-secret'
    process.env.JWT_SECRET = secret
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, secret)
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin/').set('Authorization', `Bearer ${token}`)
    expect([200, 304]).toContain(res.status)
    expect(typeof res.headers['content-security-policy']).toBe('string')
  })
})
