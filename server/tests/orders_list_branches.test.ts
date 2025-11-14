import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'
import { OrderState } from '../src/enums/status'

function tokenFor(sub: string) {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me'
  return jwt.sign({ sub, username: sub, roles: ['admin'] }, secret, { expiresIn: '1h' })
}

describe('orders list branches', () => {
  function buildApp() {
    const a = express()
    a.use(express.json())
    const ordersRouter = require(path.join(__dirname, '../src/routes/orders')).default
    a.use('/api', ordersRouter)
    return a
  }

  test('mine=true without token returns 401', async () => {
    jest.resetModules()
    const app = buildApp()
    const res = await request(app).get('/api/orders?mine=true')
    expect(res.status).toBe(401)
  })

  test('mine=true invalid token returns 401', async () => {
    jest.resetModules()
    const app = buildApp()
    const res = await request(app).get('/api/orders?mine=true').set('Authorization', 'Bearer invalid')
    expect(res.status).toBe(401)
    expect(res.body.message).toMatch(/invalid token/i)
  })

  test('format=object with pagination and sort fallback', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([
        { id: '1', state: OrderState.PENDING_VOUCHER, address: 'a', createdAt: new Date(Date.now() - 1000), updatedAt: new Date() },
        { id: '2', state: OrderState.REJECTED, address: 'b', createdAt: new Date(Date.now() - 2000), updatedAt: new Date() },
        { id: '3', state: OrderState.IN_REVIEW, address: 'c', createdAt: new Date(Date.now() - 3000), updatedAt: new Date() },
      ])
    } }))
    const app = buildApp()
    const res = await request(app).get('/api/orders?format=object&limit=2&order=asc&sort=unknown')
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(2)
    expect(res.body.total).toBe(3)
    jest.dontMock('../src/repo/orderRepo')
  })

  test('state filter applies', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => ([
        { id: '1', state: OrderState.PENDING_VOUCHER, address: 'a', createdAt: new Date(), updatedAt: new Date() },
        { id: '2', state: OrderState.REJECTED, address: 'b', createdAt: new Date(), updatedAt: new Date() },
      ])
    } }))
    const app = buildApp()
    const res = await request(app).get(`/api/orders?state=${encodeURIComponent(OrderState.REJECTED)}&format=object`)
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(1)
    expect(res.body.items[0].state).toBe(OrderState.REJECTED)
    jest.dontMock('../src/repo/orderRepo')
  })

  test('fallback when repo throws returns empty with headers', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      list: async () => { throw new Error('db down') }
    } }))
    const app = buildApp()
    const res = await request(app).get('/api/orders?format=object&limit=5&page=2')
    expect(res.status).toBe(200)
    expect(res.headers['x-total-count']).toBe('0')
    expect(res.body.items).toEqual([])
    expect(res.body.page).toBe(2)
    expect(res.body.limit).toBe(5)
    jest.dontMock('../src/repo/orderRepo')
  })
})
