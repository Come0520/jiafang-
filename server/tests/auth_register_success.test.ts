import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth register success', () => {
  test('register returns 201 and token', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: (k: string) => (k === 'jwt.expiresIn' ? '1h' : 'secret') }))
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'createUser').mockResolvedValueOnce({ id: 'u2', username: 'u2', passwordHash: 'h', roles: ['operator'] } as any)
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/register').send({ username: 'u2', password: 'p123456' })
    expect(res.status).toBe(201)
    expect(typeof res.body.accessToken).toBe('string')
  })
})

