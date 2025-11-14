import request from 'supertest'

describe('auth invalid token branch', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('GET /api/auth/me with invalid token returns 401', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalidtoken')
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
    expect(res.body.message).toBe('invalid token')
  })
})

