import express from 'express'
import request from 'supertest'
import path from 'path'

describe('orders sort=createdAt order=desc', () => {
  test('returns newest first with pagination', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([
        { id: '1', createdAt: new Date(Date.now() - 3000), updatedAt: new Date() },
        { id: '2', createdAt: new Date(Date.now() - 1000), updatedAt: new Date() },
        { id: '3', createdAt: new Date(Date.now() - 2000), updatedAt: new Date() },
      ])
    } }))
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter)
    const res = await request(app).get('/api/orders?format=object&order=desc&sort=createdAt&limit=2')
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(2)
    expect(res.body.items[0].id).toBe('2')
  })
})

