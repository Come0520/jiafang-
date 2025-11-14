import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('auth login branches', () => {
  function build() {
    const app = express()
    app.use(express.json())
    const authRouter = require(path.join(__dirname, '../src/routes/auth')).default
    app.use('/api', authRouter)
    return app
  }

  test('dev admin login returns token', async () => {
    process.env.DEV_ADMIN_ENABLED = 'true'
    process.env.DEV_ADMIN_USER = 'admin'
    process.env.DEV_ADMIN_PASS = 'admin123'
    process.env.JWT_SECRET = 's'
    const app = build()
    const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' })
    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('devAdmin')
    expect(typeof res.body.accessToken).toBe('string')
  })

  test('disabled user rejects with 403', async () => {
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce({ id: 'u', username: 'user', passwordHash: 'h', roles: ['operator'], disabledAt: new Date() } as any)
    const app = build()
    const res = await request(app).post('/api/auth/login').send({ username: 'user', password: 'p123456' })
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('ACCOUNT_DISABLED')
  })

  test('password mismatch returns 401', async () => {
    jest.resetModules()
    const repo = require('../src/repo/userRepo')
    jest.spyOn(repo.userRepo, 'findByUsername').mockResolvedValueOnce({ id: 'u', username: 'user', passwordHash: 'h', roles: ['operator'] } as any)
    jest.doMock('bcrypt', () => ({ compare: async () => false }))
    const app = build()
    const res = await request(app).post('/api/auth/login').send({ username: 'user', password: 'wrong123' })
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
  })

  test('db unavailable returns 503', async () => {
    const repo = require('../src/repo/userRepo')
    const err = new Error('Unable to establish a connection')
    ;(err as any).name = 'PrismaClientInitializationError'
    ;(err as any).code = 'P1001'
    jest.spyOn(repo.userRepo, 'findByUsername').mockRejectedValueOnce(err)
    const app = build()
    const res = await request(app).post('/api/auth/login').send({ username: 'user', password: 'p123456' })
    expect(res.status).toBe(503)
    expect(res.body.code).toBe('DB_UNAVAILABLE')
    expect(typeof res.body.traceId === 'string' || res.body.traceId === undefined).toBeTruthy()
  })

  test('/auth/me returns roles for valid token', async () => {
    process.env.JWT_SECRET = 'secret'
    const token = jwt.sign({ sub: 'u', username: 'alice', roles: ['operator', 'admin'] }, 'secret')
    const app = build()
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.username).toBe('alice')
    expect(res.body.roles).toContain('admin')
  })
})
