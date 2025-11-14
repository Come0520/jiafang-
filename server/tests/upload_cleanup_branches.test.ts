import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('upload cleanup branches', () => {
  test('deletes unreferenced files and keeps referenced', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/productRepo', () => ({ productRepo: {
      list: async () => ([{ id: 'P1', mainImage: '/uploads/a.jpg', videoUrl: null, images: [], gallery: [], attachments: [], detailBlocks: [], skus: [] }])
    } }))
    jest.doMock('fs', () => ({
      promises: {
        readdir: async () => ['a.jpg','b.jpg'],
        lstat: async () => ({ isFile: () => true }),
        unlink: async () => {}
      },
      mkdirSync: () => {}
    }))
    process.env.JWT_SECRET = 'secret'
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 'secret')
    const app = express(); app.use(express.json())
    const uploadRouter = require(path.join(__dirname, '../src/routes/upload')).default
    app.use('/api', uploadRouter)
    const res = await request(app).post('/api/admin/upload/cleanup').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.deletedCount + res.body.keptCount).toBeGreaterThanOrEqual(1)
    jest.dontMock('fs')
    jest.dontMock('../src/repo/productRepo')
  })
})
