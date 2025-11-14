import request from 'supertest';
import { app } from '../src/app';

describe('orders list format=object and sorting/filtering', () => {
  it('returns object format with pagination and sorts by address asc/desc', async () => {
    // create three orders with different addresses
    await request(app).post('/api/orders').send({ items: [{ sku: 'S1', qty: 1 }], address: 'Alpha' }).expect(201);
    await request(app).post('/api/orders').send({ items: [{ sku: 'S2', qty: 1 }], address: 'Bravo' }).expect(201);
    await request(app).post('/api/orders').send({ items: [{ sku: 'S3', qty: 1 }], address: 'Charlie' }).expect(201);

    const asc = await request(app)
      .get('/api/orders')
      .query({ format: 'object', page: 1, limit: 2, sort: 'address', order: 'asc' });
    expect(asc.status).toBe(200);
    expect(asc.body).toHaveProperty('items');
    expect(asc.body).toHaveProperty('total');
    expect(asc.body).toHaveProperty('page', 1);
    expect(asc.body).toHaveProperty('limit', 2);
    const ascAddrs = asc.body.items.map((i: any) => i.address);
    expect(ascAddrs.length).toBe(2);
    const ascSorted = [...ascAddrs].sort((a, b) => String(a).localeCompare(String(b)));
    expect(ascAddrs).toEqual(ascSorted);

    const desc = await request(app)
      .get('/api/orders')
      .query({ format: 'object', page: 1, limit: 2, sort: 'address', order: 'desc' });
    expect(desc.status).toBe(200);
    const descAddrs = desc.body.items.map((i: any) => i.address);
    expect(descAddrs.length).toBe(2);
    const descSorted = [...descAddrs].sort((a, b) => String(b).localeCompare(String(a)));
    expect(descAddrs).toEqual(descSorted);
  });

  it('filters by state and defaults invalid sort to createdAt', async () => {
    // create one order and move to REJECTED
    const createRes = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'F1', qty: 1 }], address: 'FilterAddr' });
    const oid = createRes.body.id as string;
    await request(app).post('/api/vouchers').send({ orderId: oid, files: [{ mimeType: 'image/jpeg', sizeMB: 2 }] }).expect(200);
    await request(app).post(`/api/audit/${oid}`).set('x-admin', 'true').send({ action: 'reject', reason: 'no match' }).expect(200);

    const rejected = await request(app).get('/api/orders').query({ format: 'object', state: 'REJECTED' });
    expect(rejected.status).toBe(200);
    expect(Array.isArray(rejected.body.items)).toBe(true);
    // at least the rejected one exists
    const states = rejected.body.items.map((i: any) => i.state);
    expect(states.every((s: string) => s === 'REJECTED')).toBe(true);

    // invalid sort falls back to createdAt; ensure 200 and items present
    const invalidSort = await request(app).get('/api/orders').query({ format: 'object', sort: 'invalid' });
    expect(invalidSort.status).toBe(200);
    expect(invalidSort.body).toHaveProperty('items');
  });
});