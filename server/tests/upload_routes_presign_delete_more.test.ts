import express from 'express'
import request from 'supertest'
import path from 'path'

describe('upload routes presign/delete more branches', () => {
  function build() {
    const app = express(); app.use(express.json())
    const uploadRouter = require(path.join(__dirname, '../src/routes/upload')).default
    app.use('/api', uploadRouter); return app
  }

  test('presign invalid payload returns 400', async () => {
    process.env.JWT_SECRET = 's'
    const token = require('jsonwebtoken').sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).post('/api/admin/upload/presign').set('Authorization', `Bearer ${token}`).send({})
    expect(res.status).toBe(400)
  })

  test('presign failure returns 500 with message', async () => {
    jest.resetModules()
    jest.doMock('../src/services/upload', () => ({ uploadService: { presign: async () => { throw new Error('boom') } } }))
    process.env.JWT_SECRET = 's'
    const token = require('jsonwebtoken').sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).post('/api/admin/upload/presign').set('Authorization', `Bearer ${token}`).send({ objectKey: 'a/b.png', contentType: 'image/png' })
    expect(res.status).toBe(500)
    expect(res.body.code).toBe('PRESIGN_FAILED')
  })

  test('remote delete maps objectKey from public url and succeeds', async () => {
    jest.resetModules()
    process.env.UPLOAD_PROVIDER = 'oss'
    jest.doMock('config', () => ({ has: (k: string) => k === 'upload.oss.publicBaseUrl', get: (k: string) => {
      if (k === 'upload.oss.publicBaseUrl') return 'https://oss.example.com/public'
      return 'x'
    } }))
    jest.doMock('../src/services/upload', () => ({ uploadService: { deleteObject: async () => true } }))
    process.env.JWT_SECRET = 's'
    const token = require('jsonwebtoken').sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).post('/api/admin/upload/delete').set('Authorization', `Bearer ${token}`).send({ url: 'https://oss.example.com/public/dir/file.png' })
    expect(res.status).toBe(200)
    expect(res.body.deleted).toBe(true)
    expect(res.body.objectKey).toBe('dir/file.png')
  })

  test('local delete invalid path resolves to not found (404)', async () => {
    process.env.JWT_SECRET = 's'
    const token = require('jsonwebtoken').sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).post('/api/admin/upload/delete').set('Authorization', `Bearer ${token}`).send({ url: '/uploads/../../etc/passwd' })
    expect(res.status).toBe(404)
    expect(res.body.code).toBe('FILE_NOT_FOUND')
  })
})
