import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('upload routes presign success', () => {
  test('returns presigned data', async () => {
    jest.resetModules()
    jest.doMock('../src/services/upload', () => ({ uploadService: { presign: async () => ({ uploadUrl: 'u', objectKey: 'k', headers: { 'Content-Type': 'image/png' }, expiresAt: Date.now(), publicUrl: '/uploads/x' }) } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = express(); app.use(express.json())
    const uploadRouter = require(path.join(__dirname, '../src/routes/upload')).default
    app.use('/api', uploadRouter)
    const res = await request(app).post('/api/admin/upload/presign').set('Authorization', `Bearer ${token}`).send({ objectKey: 'a/b.png', contentType: 'image/png' })
    expect(res.status).toBe(200)
    expect(res.body.objectKey).toBe('k')
  })
})

