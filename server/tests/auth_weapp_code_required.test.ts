import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth weapp code required', () => {
  test('returns 400 when code missing', async () => {
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/weapp-login').send({})
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_FAILED')
  })
})

