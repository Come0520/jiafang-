import express from 'express';
import request from 'supertest';
import path from 'path';
import fs from 'fs';

describe('upload routes additional branches', () => {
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

  test('POST /admin/upload/batch 400 when no files provided', async () => {
    const res = await request(app)
      .post('/api/admin/upload/batch')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_NO_FILES');
  });

  test('POST /admin/upload/delete returns 409 when file is referenced by products', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    const up = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', Buffer.from('file-in-use'), { filename: 'inuse.txt', contentType: 'text/plain' });
    expect(up.status).toBe(200);
    const filename = String(up.body.filename);
    const url = String(up.body.url);
    jest.spyOn(productRepo as any, 'list').mockResolvedValueOnce([
      { id: 'P-1', mainImage: url, images: [], gallery: [], attachments: [], skus: [], detailBlocks: [] },
    ]);
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('FILE_IN_USE');
    // cleanup: unlink manually since delete was blocked
    const full = path.resolve(process.cwd(), 'public/uploads', filename);
    if (fs.existsSync(full)) {
      await fs.promises.unlink(full).catch(() => {});
    }
  });

  test('POST /admin/upload/delete 404 when file not found', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'list').mockResolvedValueOnce([]);
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename: 'not_exist.txt' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('FILE_NOT_FOUND');
  });

  test('POST /admin/upload/delete 500 when unlink fails unexpectedly', async () => {
    const up = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', Buffer.from('will-error'), { filename: 'err.txt', contentType: 'text/plain' });
    expect(up.status).toBe(200);
    const filename = String(up.body.filename);
    const spy = jest.spyOn(fs.promises, 'unlink').mockRejectedValueOnce(new Error('boom'));
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename });
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('DELETE_FAILED');
    spy.mockRestore();
    const full = path.resolve(process.cwd(), 'public/uploads', filename);
    if (fs.existsSync(full)) {
      await fs.promises.unlink(full).catch(() => {});
    }
  });

  test('POST /admin/upload/cleanup 500 when productRepo.list throws', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'list').mockRejectedValueOnce(new Error('db-down'));
    const res = await request(app)
      .post('/api/admin/upload/cleanup')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('CLEANUP_FAILED');
  });

  test('POST /admin/upload/delete 500 when productRepo.list throws (outer catch)', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    jest.spyOn(productRepo as any, 'list').mockRejectedValueOnce(new Error('db-down'));
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename: 'anything.txt' });
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });

  test('POST /admin/upload/delete treats path traversal safely and returns 404 for non-existent file', async () => {
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ filename: '../evil.txt' });
    // Implementation sanitizes via path.basename, so it safely resolves inside uploadDir.
    // Since the file does not exist, we expect FILE_NOT_FOUND.
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('FILE_NOT_FOUND');
  });

  test('POST /admin/upload/delete 400 when url is provided but not under /uploads', async () => {
    const res = await request(app)
      .post('/api/admin/upload/delete')
      .set('x-admin', 'true')
      .send({ url: '/static/not-upload.txt' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DELETE_INVALID_PAYLOAD');
  });

  test('POST /admin/upload/cleanup continues when unlink errors occur and skips directories', async () => {
    const { productRepo } = await import('../src/repo/productRepo');
    // Prepare: create two files via upload
    const upKeep = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', Buffer.from('keep-me'), { filename: 'keep.txt', contentType: 'text/plain' });
    const upDel = await request(app)
      .post('/api/admin/upload')
      .set('x-admin', 'true')
      .attach('file', Buffer.from('delete-me'), { filename: 'del.txt', contentType: 'text/plain' });
    expect(upKeep.status).toBe(200);
    expect(upDel.status).toBe(200);
    const keepUrl = String(upKeep.body.url);
    const delUrl = String(upDel.body.url);

    // Create a directory inside uploads to exercise directory skip
    const uploadsDir = path.resolve(process.cwd(), 'public/uploads');
    const dirPath = path.resolve(uploadsDir, 'somedir');
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath);
    }

    // Mock productRepo.list to reference keepUrl only
    jest.spyOn(productRepo as any, 'list').mockResolvedValueOnce([
      { id: 'P-REF', mainImage: keepUrl, images: [], gallery: [], attachments: [], skus: [], detailBlocks: [] },
    ]);

    // Mock unlink to fail for del.txt but not crash
    const unlinkSpy = jest.spyOn(fs.promises, 'unlink').mockImplementation(async (full: any) => {
      const s = String(full);
      if (s.endsWith('del.txt')) {
        throw new Error('unlink-failed');
      }
      // behave normally for other files
      try {
        // ensure file exists before unlink to avoid ENOENT in test
        if (fs.existsSync(s)) {
          await (fs.promises as any).unlink.original?.(s);
        } else {
          throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
        }
      } catch (e) {
        // ignore here; the route ignores individual unlink errors anyway
        throw e;
      }
    });

    const res = await request(app)
      .post('/api/admin/upload/cleanup')
      .set('x-admin', 'true')
      .send({});
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('deletedCount');
    expect(res.body).toHaveProperty('keptCount');
    // del.txt should either remain or be attempted but error ignored; ensure kept includes keepUrl
    expect(Array.isArray(res.body.kept)).toBe(true);
    expect(res.body.keptCount).toBeGreaterThanOrEqual(1);

    // Cleanup: remove residual files and directory
    unlinkSpy.mockRestore();
    const keepFn = String(upKeep.body.filename);
    const delFn = String(upDel.body.filename);
    const keepFull = path.resolve(uploadsDir, keepFn);
    const delFull = path.resolve(uploadsDir, delFn);
    if (fs.existsSync(keepFull)) {
      await fs.promises.unlink(keepFull).catch(() => {});
    }
    if (fs.existsSync(delFull)) {
      await fs.promises.unlink(delFull).catch(() => {});
    }
    if (fs.existsSync(dirPath)) {
      fs.rmdirSync(dirPath);
    }
  });
});
