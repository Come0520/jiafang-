import express from 'express'
import request from 'supertest'
import path from 'path'
import jwt from 'jsonwebtoken'
import { Role } from '../src/enums/Role'

describe('products list professor_customer price and filters', () => {
  test('uses compareAtPrice for professor and applies brand/minPrice filters', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/productRepo', () => ({ productRepo: {
      list: async () => ([{
        id: 'P1', name: 'Towel', brand: 'A', category: 'home', mainImage: '/uploads/a.png',
        skus: [
          { sku: 'S1', price: 300, compareAtPrice: 500 },
          { sku: 'S2', price: 200, compareAtPrice: 400 }
        ],
        images: [], gallery: [], attachments: [], detailBlocks: []
      }])
    } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'u', username: 'prof', roles: [Role.PROFESSOR_CUSTOMER] }, 's')
    const app = express(); app.use(express.json())
    const productsRouter = require(path.join(__dirname, '../src/routes/products')).default
    app.use('/api', productsRouter)
    const res = await request(app).get('/api/products?brand=A&minPrice=400').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.length).toBe(1)
    expect(res.body[0].minPrice).toBe(400)
    expect(res.body[0].priceApproved).toBe(false)
  })
})

