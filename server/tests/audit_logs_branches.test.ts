import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('audit logs branches', () => {
  function build() {
    const app = express(); app.use(express.json())
    const auditRouter = require(path.join(__dirname, '../src/routes/audit')).default
    app.use('/api', auditRouter); return app
  }

  test('validation fails for bad query', async () => {
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'admin', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).get('/api/audit/logs?page=0').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(400)
  })

  test('format=object returns items with headers', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/auditRepo', () => ({ auditRepo: {
      list: async () => ([{ id: '1', userId: 'u', action: 'a', targetType: 'order', targetId: 'o1', payload: { x: 1 }, createdAt: new Date() }]),
      count: async () => 1,
    } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'admin', username: 'admin', roles: ['admin'] }, 's')
    const app = build()
    const res = await request(app).get('/api/audit/logs?action=a&format=object').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.headers['x-total-count']).toBe('1')
    expect(res.body.items.length).toBe(1)
  })
})
