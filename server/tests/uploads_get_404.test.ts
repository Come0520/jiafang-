import request from 'supertest'

describe('uploads static GET 404', () => {
  test('non-existing file returns 404', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/uploads/not-exists.txt')
    expect(res.status).toBe(404)
  })
})

