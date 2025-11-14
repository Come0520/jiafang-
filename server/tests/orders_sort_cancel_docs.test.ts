import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'
import { OrderState } from '../src/enums/status'

describe('orders sorting, cancel and docs branches', () => {
  function build() {
    const app = express(); app.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    app.use('/api', ordersRouter); return app
  }

  test('address sort asc handles nulls and pagination', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([
        { id: '1', state: OrderState.PENDING_VOUCHER, address: null, createdAt: new Date(), updatedAt: new Date() },
        { id: '2', state: OrderState.REJECTED, address: 'b', createdAt: new Date(), updatedAt: new Date() },
        { id: '3', state: OrderState.IN_REVIEW, address: 'a', createdAt: new Date(), updatedAt: new Date() },
      ])
    } }))
    const app = build()
    const res = await request(app).get('/api/orders?format=object&order=asc&sort=address&limit=2')
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(2)
    // null address should be first in asc
    expect(res.body.items[0].address).toBeNull()
  })

  test('cancel not allowed branch returns 400', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      get: async () => ({ id: 'X', state: OrderState.SHIPPED, address: 'z', createdAt: new Date(), updatedAt: new Date(), items: [] })
    } }))
    const app = build()
    const res = await request(app).post('/api/orders/X/cancel')
    expect(res.status).toBe(400)
  })

  test('quotation.csv returns 200 with default fallback info', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      get: async () => ({ id: 'Q', userId: 'U', state: OrderState.PENDING_VOUCHER, address: 'addr', createdAt: new Date(), updatedAt: new Date(), items: [{ sku: 'S1', qty: 2 }] })
    } }))
    // mock prisma productSku to return undefined
    jest.doMock('../src/db/prisma', () => ({ db: { productSku: { findUnique: async () => null } } }))
    // productRepo.list returns empty
    jest.doMock('../src/repo/productRepo', () => ({ productRepo: { list: async () => [] } }))
    process.env.JWT_SECRET = 'secret'
    const token = jwt.sign({ sub: 'admin', username: 'admin', roles: ['admin'] }, 'secret')
    const app = build()
    const res = await request(app).get('/api/orders/Q/quotation.csv').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/text\/csv/)
  })

  test('purchase-order.pdf returns 200 when pdfkit available', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      get: async () => ({ id: 'P', userId: 'U', state: OrderState.IN_REVIEW, address: 'addr', createdAt: new Date(), updatedAt: new Date(), items: [] })
    } }))
    // ensure require('pdfkit') fails by not mocking and assuming it's absent
    process.env.JWT_SECRET = 'secret'
    const token = jwt.sign({ sub: 'admin', username: 'admin', roles: ['admin'] }, 'secret')
    const app = build()
    const res = await request(app).get('/api/orders/P/purchase-order.pdf').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
  })
})
