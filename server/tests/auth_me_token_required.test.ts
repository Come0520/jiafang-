import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth me token required', () => {
  test('missing Authorization returns 401', async () => {
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).get('/api/auth/me')
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
  })
})

