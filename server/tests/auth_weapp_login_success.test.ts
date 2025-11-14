import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth weapp login success', () => {
  test('returns token when session has openid', async () => {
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
    g.fetch = async () => ({ json: async () => ({ openid: 'openid1', unionid: 'union1' }) })
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce(null)
    jest.spyOn(repo.userRepo, 'createUser').mockResolvedValueOnce({ id: 'u', username: 'wx_union1', passwordHash: 'h', roles: ['customer'] } as any)
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/weapp-login').send({ code: 'abc' })
    expect(res.status).toBe(200)
    expect(typeof res.body.accessToken).toBe('string')
  })
})
