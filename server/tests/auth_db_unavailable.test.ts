import express from 'express';
import request from 'supertest';
import path from 'path';
import { attachTraceId } from '../src/middleware/trace';
import { userRepo } from '../src/repo/userRepo';

describe('auth routes - DB unavailable graceful handling', () => {
  const app = express();
  app.use(express.json());
  app.use(attachTraceId);
  const authRouter = require(path.join(__dirname, '../src/routes/auth')).default;
  app.use('/api', authRouter);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('login returns 503 with traceId when Prisma initialization error occurs', async () => {
    jest.spyOn(userRepo, 'findByUsername').mockRejectedValueOnce({
      name: 'PrismaClientInitializationError',
      message: 'Unable to establish a connection to the database',
    } as any);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'any', password: 'anypass' })
      .expect(503);

    const headerTrace = res.headers['x-trace-id'];
    expect(headerTrace).toBeTruthy();
    expect(res.body.code).toBe('DB_UNAVAILABLE');
    expect(res.body.traceId).toBe(headerTrace);
  });

  test('register returns 503 with traceId when DB connection code P1001', async () => {
    jest.spyOn(userRepo, 'createUser').mockRejectedValueOnce({
      code: 'P1001',
      message: 'The database server at localhost:5432 was not reached',
    } as any);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'newuser', password: 'newpass123' })
      .expect(503);

    const headerTrace = res.headers['x-trace-id'];
    expect(headerTrace).toBeTruthy();
    expect(res.body.code).toBe('DB_UNAVAILABLE');
    expect(res.body.traceId).toBe(headerTrace);
  });
});