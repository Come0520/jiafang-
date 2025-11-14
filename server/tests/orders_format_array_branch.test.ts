import express from 'express'
import request from 'supertest'
import path from 'path'

describe('orders format=array branch', () => {
  test('returns array output', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([{ id: '1' }, { id: '2' }])
    } }))
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter)
    const res = await request(app).get('/api/orders?format=array')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
    expect(res.body.length).toBe(2)
  })
})

