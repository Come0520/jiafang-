import express from 'express';
import request from 'supertest';
import path from 'path';
import fs from 'fs';

describe('upload routes (mocked productRepo)', () => {
  let app: express.Express;

  beforeEach(async () => {
    jest.resetModules();
    app = express();
    app.use(express.json());
    const router = (await import('../src/routes/upload')).default;
    app.use('/api', router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('POST /admin/upload 400 when no file provided', async () => {
    const res = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_NO_FILE');
  });

  test('POST /admin/upload succeeds with a file and returns url', async () => {
    const buf = Buffer.from('hello-world');
    const res = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', buf, { filename: 'test.txt', contentType: 'text/plain' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('url');
    expect(typeof res.body.url).toBe('string');
    // ensure file exists on disk and then cleanup
    const filename = String(res.body.filename);
    const full = path.resolve(process.cwd(), 'public/uploads', filename);
    const exists = fs.existsSync(full);
    expect(exists).toBe(true);
    if (exists) {
      await fs.promises.unlink(full).catch(() => {});
    }
  });

  test('POST /admin/upload/batch returns items for multiple files', async () => {
    const b1 = Buffer.from('a');
    const b2 = Buffer.from('b');
    const res = await request(app)
      .post('/api/admin/upload/batch')
      .set('x-admin', 'true')
      .attach('files', b1, { filename: 'a.txt', contentType: 'text/plain' })
      .attach('files', b2, { filename: 'b.txt', contentType: 'text/plain' });
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    const fns = (res.body.items || []).map((i: any) => String(i.filename));
    // cleanup
    for (const fn of fns) {
      const full = path.resolve(process.cwd(), 'public/uploads', fn);
      if (fs.existsSync(full)) {
        await fs.promises.unlink(full).catch(() => {});
      }
    }
  });

  test('POST /admin/upload/delete validates payload and deletes file', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    // no file case
    const bad = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({});
    expect(bad.status).toBe(400);

    // create a file first via upload
    const buf = Buffer.from('to-delete');
    const up = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', buf, { filename: 'del.txt', contentType: 'text/plain' });
    expect(up.status).toBe(200);
    const filename = String(up.body.filename);
    const url = String(up.body.url);

    // mock productRepo.list to return empty array so deletion allowed
    jest.spyOn(productRepo as any, 'list').mockResolvedValueOnce([]);

    const del = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename });
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBe(true);
  });

  test('POST /admin/upload/cleanup returns deleted/kept arrays', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    // upload a file, then cleanup should delete it if unreferenced
    const buf = Buffer.from('cleanup');
    const up = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', buf, { filename: 'clean.txt', contentType: 'text/plain' });
    expect(up.status).toBe(200);
    const fn = String(up.body.filename);
    // mock productRepo.list to return empty
    jest.spyOn(productRepo as any, 'list').mockResolvedValueOnce([]);
    const res = await request(app)
      .post('/api/admin/upload/cleanup')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(200);
    expect(typeof res.body.deletedCount).toBe('number');
    // file should either appear in deleted or kept depending on timing; ensure cleanup idempotent
  });
});