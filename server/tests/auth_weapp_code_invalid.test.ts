import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth weapp code invalid', () => {
  test('returns 400 when session has no openid', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: (k: string) => ['weapp.enabled','jwt.secret','jwt.expiresIn','rateLimitLogin','weapp.appid','weapp.secret'].includes(k), get: (k: string) => {
      if (k === 'weapp.enabled') return true
      if (k === 'jwt.secret') return 'secret'
      if (k === 'jwt.expiresIn') return '1h'
      if (k === 'rateLimitLogin') return { windowMs: 60000, maxRequests: 100 }
      if (k === 'weapp.appid') return 'appid'
      if (k === 'weapp.secret') return 'secret'
      return 'x'
    } }))
    const g: any = globalThis as any
    g.fetch = async () => ({ json: async () => ({ errcode: 400, errmsg: 'invalid code' }) })
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/weapp-login').send({ code: 'abc' })
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('WEAPP_CODE_INVALID')
  })
})

