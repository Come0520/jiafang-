import request from 'supertest'

describe('error middleware attaches traceId', () => {
  beforeEach(() => {
    jest.resetModules()
  })

  test('GET /_throw returns SERVER_ERROR with traceId', async () => {
    process.env.TEST_ERR_ROUTE = 'true'
    const { app } = await import('../src/app')
    const res = await request(app).get('/_throw')
    expect(res.status).toBe(500)
    expect(res.body.code).toBe('SERVER_ERROR')
    expect(typeof res.body.traceId).toBe('string')
  })
})

