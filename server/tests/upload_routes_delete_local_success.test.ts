import express from 'express'
import request from 'supertest'
import path from 'path'
import fs from 'fs'
import jwt from 'jsonwebtoken'

describe('upload routes local delete success', () => {
  test('deletes existing local file', async () => {
    const fn = `to-del_${Date.now()}_${Math.random().toString(36).slice(2,8)}.txt`
    const p = path.resolve(process.cwd(), 'public/uploads', fn)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, 'x')
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'u', username: 'admin', roles: ['admin'] }, 's')
    const app = express(); app.use(express.json())
    const uploadRouter = require(path.join(__dirname, '../src/routes/upload')).default
    app.use('/api', uploadRouter)
    const res = await request(app).post('/api/admin/upload/delete').set('Authorization', `Bearer ${token}`).send({ url: `/uploads/${fn}` })
    expect(res.status).toBe(200)
    expect(res.body.deleted).toBe(true)
  })
})
