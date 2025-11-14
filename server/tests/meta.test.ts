import request from 'supertest';
import { app } from '../src/app';

describe('meta status', () => {
  it('lists order states', async () => {
    const res = await request(app).get('/api/meta/status');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.orderStates)).toBe(true);
    expect(res.body.orderStates).toContain('PENDING_VOUCHER');
    expect(res.body.orderStates).toContain('CANCELLED');
  });
});