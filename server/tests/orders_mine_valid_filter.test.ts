import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'

describe('orders mine=true valid token filter', () => {
  test('filters to current user orders', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([
        { id: '1', userId: 'u', state: 'PENDING_VOUCHER', address: 'a', createdAt: new Date(), updatedAt: new Date() },
        { id: '2', userId: 'v', state: 'PENDING_VOUCHER', address: 'b', createdAt: new Date(), updatedAt: new Date() },
      ])
    } }))
    process.env.JWT_SECRET = 'secret'
    const token = jwt.sign({ sub: 'u', username: 'bob', roles: ['operator'] }, 'secret')
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter)
    const res = await request(app).get('/api/orders?mine=true&format=object').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(1)
    expect(res.body.items[0].id).toBe('1')
  })
})

