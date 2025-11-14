import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth register db unavailable', () => {
  test('returns 503 when prisma init fails', async () => {
    const repo = require('../src/repo/userRepo')
    const e = new Error('Unable to establish a connection') as any
    e.name = 'PrismaClientInitializationError'
    e.code = 'P1001'
    jest.spyOn(repo.userRepo, 'createUser').mockRejectedValueOnce(e)
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/register').send({ username: 'user', password: 'p123456' })
    expect(res.status).toBe(503)
    expect(res.body.code).toBe('DB_UNAVAILABLE')
  })
})

