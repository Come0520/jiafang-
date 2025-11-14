import request from 'supertest'

describe('health version reads from env', () => {
  test('APP_VERSION is returned', async () => {
    process.env.APP_VERSION = '9.9.9'
    const { app } = await import('../src/app')
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body.version).toBe('9.9.9')
  })
})

