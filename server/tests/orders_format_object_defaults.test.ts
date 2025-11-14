import express from 'express'
import request from 'supertest'
import path from 'path'

describe('orders format=object default page/limit', () => {
  test('uses defaults when limit/page not provided', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([{ id: '1' }, { id: '2' }, { id: '3' }])
    } }))
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter)
    const res = await request(app).get('/api/orders?format=object')
    expect(res.status).toBe(200)
    expect(res.body.page).toBe(1)
    expect(res.body.limit).toBe(10)
  })
})
