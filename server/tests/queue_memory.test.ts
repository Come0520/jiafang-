import { createQueue, createWorker } from '../src/jobs/queue';

describe('queue adapter memory driver', () => {
  const OLD = { ...process.env };
  beforeAll(() => {
    process.env.QUEUE_DRIVER = 'memory';
    delete process.env.REDIS_URL;
  });
  afterAll(() => {
    process.env = OLD;
  });

  it('processes jobs with memory queue and worker', async () => {
    const received: any[] = [];
    const worker = await createWorker('q-test', async (data) => {
      received.push(data);
    });
    await worker.start();

    const q = await createQueue('q-test');
    await q.add('job1', { hello: 'world' });

    await new Promise((r) => setTimeout(r, 10));
    expect(received.length).toBeGreaterThan(0);
    expect(received[0]).toEqual({ hello: 'world' });
    await worker.stop();
  });
});