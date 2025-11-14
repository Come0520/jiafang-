import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('auth register and weapp branches', () => {
  let app: express.Express
  beforeEach(() => {
    jest.resetModules()
    app = express()
    app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
  })

  test('register conflict returns 409', async () => {
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'createUser').mockRejectedValueOnce(new Error('USER_EXISTS'))
    process.env.JWT_SECRET = 'reg-secret'
    const res = await request(app).post('/api/auth/register').send({ username: 'user', password: 'p123456' })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe('USER_EXISTS')
  })

  test('weapp disabled returns 503', async () => {
    jest.doMock('config', () => ({ has: () => true, get: (k: string) => {
      if (k === 'weapp.enabled') return false
      if (k === 'jwt.secret') return 'secret'
      if (k === 'rateLimitLogin') return { windowMs: 60000, maxRequests: 100 }
      if (k === 'rateLimit') return { windowMs: 60000, maxRequests: 1000 }
      if (k === 'voucher.maxSizeMB') return 5
      if (k === 'voucher.allowedTypes') return ['image/jpeg']
      return 'x'
    } }))
    jest.resetModules()
    const a = express()
    a.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    a.use('/api', authRouter)
    const res = await request(a).post('/api/auth/weapp-login').send({ code: 'mock' })
    expect(res.status).toBe(503)
    expect(res.body.code).toBe('WEAPP_DISABLED')
  })
})
