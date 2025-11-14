import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('users list validation', () => {
  test('invalid page/limit returns 400', async () => {
    const app = express(); app.use(express.json())
    const usersRouter = require(path.join(__dirname, '../src/routes/users')).default
    app.use('/api', usersRouter)
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'admin', username: 'admin', roles: ['admin'] }, 's')
    const res = await request(app).get('/api/users?page=0&limit=0').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })
})
