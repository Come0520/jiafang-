import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'
import { Role } from '../src/enums/Role'

describe('products detail professor_customer pricing branch', () => {
  test('returns masked price using compareAtPrice for professor', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/productRepo', () => ({ productRepo: {
      get: async () => ({
        id: 'P1', name: 'Towel', brand: 'A', category: 'home', mainImage: '/uploads/a.png',
        skus: [ { sku: 'S1', price: 300, compareAtPrice: 500 } ]
      })
    } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'u', username: 'prof', roles: [Role.PROFESSOR_CUSTOMER] }, 's')
    const app = express(); app.use(express.json())
    const productsRouter = require(path.join(__dirname, '../src/routes/products')).default
    app.use('/api', productsRouter)
    const res = await request(app).get('/api/products/P1').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.skus[0].price).toBe(500)
    expect(res.body.priceApproved).toBe(false)
  })
})

