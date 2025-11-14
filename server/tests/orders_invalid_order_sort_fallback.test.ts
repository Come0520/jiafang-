import express from 'express'
import request from 'supertest'
import path from 'path'

describe('orders invalid order/sort fallback', () => {
  test('falls back when order/sort invalid', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([{ id: '1' }, { id: '2' }, { id: '3' }])
    } }))
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter)
    const res = await request(app).get('/api/orders?format=object&order=up&sort=foo')
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(3)
  })
})

