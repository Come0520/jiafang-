import express from 'express'
import request from 'supertest'
import path from 'path'
import { OrderState } from '../src/enums/status'
import jwt from 'jsonwebtoken'

describe('audit action branches', () => {
  function build() {
    const app = express(); app.use(express.json())
    const auditRouter = require(path.join(__dirname, '../src/routes/audit')).default
    app.use('/api', auditRouter); return app
  }

  test('invalid action returns 400', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      get: async () => ({ id: 'X', state: OrderState.IN_REVIEW, voucherFiles: ['v1'] }),
      update: async () => ({})
    } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'reviewer', username: 'r', roles: ['reviewer'] }, 's')
    const app = build()
    const res = await request(app).post('/api/audit/X').set('Authorization', `Bearer ${token}`).send({ action: 'noop' })
    expect(res.status).toBe(400)
  })

  test('approve without voucher returns 400', async () => {
    jest.resetModules()
    jest.doMock('../src/repo/orderRepo', () => ({ orderRepo: {
      get: async () => ({ id: 'Y', state: OrderState.IN_REVIEW, voucherFiles: [] }),
      update: async () => ({})
    } }))
    process.env.JWT_SECRET = 's'
    const token = jwt.sign({ sub: 'reviewer', username: 'r', roles: ['reviewer'] }, 's')
    const app = build()
    const res = await request(app).post('/api/audit/Y').set('Authorization', `Bearer ${token}`).send({ action: 'approve' })
    expect(res.status).toBe(400)
  })
})

