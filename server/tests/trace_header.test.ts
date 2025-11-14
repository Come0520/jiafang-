import request from 'supertest';
import { app } from '../src/app';

describe('trace id header', () => {
  it('adds x-trace-id to responses', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-trace-id']).toBeDefined();
    expect(typeof res.headers['x-trace-id']).toBe('string');
  });
});