import request from 'supertest'

describe('CORS with no allowed origins configured', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('no config and empty env allows any origin', async () => {
    delete process.env.CORS_ORIGINS
    const { app } = await import('../src/app')
    const origin = 'https://any.example.com'
    const res = await request(app).get('/health').set('Origin', origin)
    expect(res.headers['access-control-allow-origin']).toBe(origin)
  })
})

