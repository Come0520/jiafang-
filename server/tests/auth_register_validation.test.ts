import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth register validation', () => {
  test('invalid payload returns 400', async () => {
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/register').send({ username: 'u', password: '1' })
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_FAILED')
  })
})

