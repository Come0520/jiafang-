import request from 'supertest'

describe('app /admin redirect on invalid token', () => {
  test('GET /admin with invalid token redirects to /admin/login', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin').set('Authorization', 'Bearer invalid')
    expect(res.status).toBe(302)
    expect(String(res.headers['location'] || '')).toBe('/admin/login')
  })

  test('GET /admin/ with invalid token redirects to /admin/login', async () => {
    const { app } = await import('../src/app')
    const res = await request(app).get('/admin/').set('Authorization', 'Bearer invalid')
    expect(res.status).toBe(302)
    expect(String(res.headers['location'] || '')).toBe('/admin/login')
  })
})

