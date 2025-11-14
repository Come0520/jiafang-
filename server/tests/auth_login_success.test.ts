import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth login success', () => {
  test('returns token when credentials valid', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: (k: string) => (k === 'jwt.expiresIn' ? '1h' : 'secret') }))
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce({ id: 'u', username: 'user', passwordHash: 'h', roles: ['operator'] } as any)
    jest.doMock('bcrypt', () => ({ compare: async () => true }))
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/login').send({ username: 'user', password: 'p123456' })
    expect(res.status).toBe(200)
    expect(typeof res.body.accessToken).toBe('string')
  })
})

