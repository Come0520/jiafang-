import request from 'supertest'

describe('admin login page CSP header', () => {
  test('GET /admin/login sets Content-Security-Policy', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin/login')
    expect([200,304]).toContain(res.status)
    expect(typeof res.headers['content-security-policy']).toBe('string')
  })
})

