import request from 'supertest'

describe('api admin root page via router', () => {
  test('GET /api/admin/ serves admin.html', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/api/admin/')
    expect([200,304]).toContain(res.status)
    expect(String(res.headers['content-type'] || '')).toMatch(/text\/html/)
  })
})
