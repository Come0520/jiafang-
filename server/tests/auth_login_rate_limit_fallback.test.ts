import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth login rate limit fallback catch branch', () => {
  test('uses default limiter when config.get throws', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: () => { throw new Error('no config') } }))
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/login').send({ username: '', password: '' })
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_FAILED')
  })
})

