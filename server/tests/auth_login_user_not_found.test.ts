import express from 'express'
import request from 'supertest'
import path from 'path'

describe('auth login user not found', () => {
  test('returns 401 when user missing', async () => {
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce(null)
    const app = express(); app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    const res = await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'p123456' })
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
  })
})

