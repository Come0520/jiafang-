import express from 'express'
import request from 'supertest'
import path from 'path'
import { Role } from '../src/enums/Role'

describe('auth weapp updates customer role when missing', () => {
  test('updateRoles succeeds and returns token', async () => {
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
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce({ id: 'u', username: 'wx_union1', roles: [Role.OPERATOR] } as any)
    jest.spyOn(repo.userRepo, 'updateRoles').mockResolvedValueOnce({ id: 'u', username: 'wx_union1', roles: [Role.OPERATOR, Role.CUSTOMER] } as any)
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/weapp-login').send({ code: 'abc' })
    expect(res.status).toBe(200)
    expect(typeof res.body.accessToken).toBe('string')
  })
})

