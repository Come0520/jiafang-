import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('upload routes delete remote fails', () => {
  test('returns 500 when deleteObject throws', async () => {
    jest.resetModules()
    process.env.UPLOAD_PROVIDER = 'oss'
    jest.doMock('config', () => ({ has: (k: string) => k === 'upload.oss.publicBaseUrl', get: (k: string) => 'https://oss.example/public' }))
    jest.doMock('../src/services/upload', () => ({ uploadService: { deleteObject: async () => { throw new Error('boom') } } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = express(); app.use(express.json())
    const uploadRouter = require(path.join(__dirname, '../src/routes/upload')).default
    app.use('/api', uploadRouter)
    const res = await request(app).post('/api/admin/upload/delete').set('Authorization', `Bearer ${token}`).send({ url: 'https://oss.example/public/dir/file.png' })
    expect(res.status).toBe(500)
    expect(res.body.code).toBe('DELETE_FAILED')
  })
})

