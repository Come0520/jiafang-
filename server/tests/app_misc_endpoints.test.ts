import request from 'supertest'

describe('app misc endpoints', () => {
  test('/ping returns pong', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/ping')
    expect(res.status).toBe(200)
    expect(res.text).toBe('pong')
  })

  test('/admin-test returns text', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin-test')
    expect(res.status).toBe(200)
    expect(res.text).toContain('admin-test-ok')
  })

  test('rate limit disabled on /api when env set', async () => {
    process.env.DISABLE_RATE_LIMIT = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/meta/status')
    expect(res.status).toBe(200)
  })
})

