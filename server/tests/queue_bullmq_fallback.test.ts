import { createQueue, createWorker } from '../src/jobs/queue';

describe('queue adapter bullmq fallback', () => {
  const OLD = { ...process.env };
  beforeAll(() => {
    process.env.QUEUE_DRIVER = 'bullmq';
    delete process.env.REDIS_URL; // force import to fail and fallback
  });
  afterAll(() => {
    process.env = OLD;
  });

  it('falls back to memory when bullmq is unavailable', async () => {
    const received: any[] = [];
    const worker = await createWorker('q-fb', async (data) => {
      received.push(data);
    });
    await worker.start();
    const q = await createQueue('q-fb');
    await q.add('job1', { n: 1 });
    await new Promise((r) => setTimeout(r, 10));
    expect(received[0]).toEqual({ n: 1 });
    await worker.stop();
    await q.add('job2', { n: 2 });
    await new Promise((r) => setTimeout(r, 10));
    expect(received.length).toBe(1); // no new processing after stop
  });
});